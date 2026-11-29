
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Video, ScheduledVideo

from io import BytesIO
from uuid import uuid4

from fastapi import UploadFile, File
from fastapi.responses import Response
from PIL import Image

from app.storage import r2_client, R2_BUCKET_NAME


router = APIRouter(
    tags=["Scheduled Videos"]
)


class ScheduleVideoRequest(BaseModel):
    video_id: int
    scheduled_at: datetime
    title: str = Field(min_length=1, max_length=255)
    description: str = ""
    tags: list[str] = []
    visibility: str = "private"


class UpdateScheduleRequest(BaseModel):
    scheduled_at: datetime | None = None
    title: str | None = Field(default=None, min_length=1, max_length=255)
    description: str | None = None
    tags: list[str] | None = None
    visibility: str | None = None


def scheduled_video_response(item):
    return {
        "id": item.id,
        "video_id": item.video_id,
        "scheduled_at": item.scheduled_at,
        "title": item.title,
        "description": item.description,
        "tags": item.tags,
        "visibility": item.visibility,
        "thumbnail_storage_key": item.thumbnail_storage_key,
        "thumbnail_content_type": item.thumbnail_content_type,
        "status": item.status,
        "youtube_video_id": item.youtube_video_id,
        "published_url": item.published_url,
        "error_message": item.error_message,
        "created_at": item.created_at,
    }



@router.post("/scheduled-videos/")
def create_schedule(
    payload: ScheduleVideoRequest,
    db: Session = Depends(get_db)
):
    video = db.get(Video, payload.video_id)

    if not video:
        raise HTTPException(
            status_code=404,
            detail="Video not found"
        )

    scheduled_at = payload.scheduled_at

    if scheduled_at.tzinfo is None:
        raise HTTPException(
            status_code=400,
            detail="Please provide a timezone-aware date and time."
        )

    if scheduled_at <= datetime.now(timezone.utc):
        raise HTTPException(
            status_code=400,
            detail="Scheduled time must be in the future."
        )

    if payload.visibility not in ["private", "unlisted", "public"]:
        raise HTTPException(
            status_code=400,
            detail="Visibility must be private, unlisted, or public."
        )

    item = ScheduledVideo(
        video_id=payload.video_id,
        scheduled_at=scheduled_at,
        title=payload.title,
        description=payload.description,
        tags=payload.tags,
        visibility=payload.visibility,
        status="scheduled"
    )

    db.add(item)
    db.commit()
    db.refresh(item)

    return scheduled_video_response(item)


@router.get("/scheduled-videos/")
def list_schedules(db: Session = Depends(get_db)):
    items = db.scalars(
        select(ScheduledVideo).order_by(
            ScheduledVideo.scheduled_at.asc()
        )
    ).all()

    return {
        "total": len(items),
        "scheduled_videos": [
            scheduled_video_response(item)
            for item in items
        ]
    }


@router.patch("/scheduled-videos/{schedule_id}")
def update_schedule(
    schedule_id: int,
    payload: UpdateScheduleRequest,
    db: Session = Depends(get_db)
):
    item = db.get(ScheduledVideo, schedule_id)

    if not item:
        raise HTTPException(
            status_code=404,
            detail="Scheduled video not found"
        )

    if item.status != "scheduled":
        raise HTTPException(
            status_code=400,
            detail="Only scheduled videos can be edited."
        )

    updates = payload.model_dump(exclude_unset=True)

    if "scheduled_at" in updates:
        scheduled_at = updates["scheduled_at"]

        if scheduled_at is None or scheduled_at.tzinfo is None:
            raise HTTPException(
                status_code=400,
                detail="Please provide a timezone-aware date and time."
            )

        if scheduled_at <= datetime.now(timezone.utc):
            raise HTTPException(
                status_code=400,
                detail="Scheduled time must be in the future."
            )

    if "visibility" in updates:
        if updates["visibility"] not in ["private", "unlisted", "public"]:
            raise HTTPException(
                status_code=400,
                detail="Invalid visibility setting."
            )

    for field, value in updates.items():
        setattr(item, field, value)

    db.commit()
    db.refresh(item)

    return scheduled_video_response(item)


@router.delete("/scheduled-videos/{schedule_id}")
def cancel_schedule(
    schedule_id: int,
    db: Session = Depends(get_db)
):
    item = db.get(ScheduledVideo, schedule_id)

    if not item:
        raise HTTPException(
            status_code=404,
            detail="Scheduled video not found"
        )

    if item.status != "scheduled":
        raise HTTPException(
            status_code=400,
            detail="Only scheduled videos can be cancelled."
        )

    db.delete(item)
    db.commit()

    return {
        "message": "Scheduled video cancelled successfully."
    }


@router.post("/scheduled-videos/{schedule_id}/thumbnail")
async def upload_scheduled_thumbnail(
    schedule_id: int,
    file: UploadFile = File(...),
    db: Session = Depends(get_db)
):
    item = db.get(ScheduledVideo, schedule_id)

    if not item:
        raise HTTPException(
            status_code=404,
            detail="Scheduled video not found"
        )

    if item.status != "scheduled":
        raise HTTPException(
            status_code=400,
            detail="Thumbnails can only be changed for scheduled videos."
        )

    allowed_types = {
        "image/jpeg": "jpg",
        "image/png": "png"
    }

    if file.content_type not in allowed_types:
        raise HTTPException(
            status_code=400,
            detail="Only JPEG and PNG images are allowed."
        )

    contents = await file.read()

    if not contents:
        raise HTTPException(status_code=400, detail="Empty image file.")

    if len(contents) > 2 * 1024 * 1024:
        raise HTTPException(
            status_code=400,
            detail="Thumbnail must not exceed 2 MB."
        )

    try:
        image = Image.open(BytesIO(contents))
        image.verify()

        if image.format not in ["JPEG", "PNG"]:
            raise ValueError("Unsupported image format.")

    except Exception:
        raise HTTPException(
            status_code=400,
            detail="Invalid image file. Please upload a valid JPEG or PNG."
        )

    extension = allowed_types[file.content_type]

    storage_key = (
        f"scheduled-thumbnails/{schedule_id}/{uuid4().hex}.{extension}"
    )

    try:
        r2_client.put_object(
            Bucket=R2_BUCKET_NAME,
            Key=storage_key,
            Body=contents,
            ContentType=file.content_type
        )

        old_storage_key = item.thumbnail_storage_key

        item.thumbnail_storage_key = storage_key
        item.thumbnail_content_type = file.content_type

        db.commit()
        db.refresh(item)

    except Exception:
        db.rollback()

        try:
            r2_client.delete_object(
                Bucket=R2_BUCKET_NAME,
                Key=storage_key
            )
        except Exception:
            pass

        raise HTTPException(
            status_code=500,
            detail="Could not save thumbnail."
        )

    if old_storage_key:
        try:
            r2_client.delete_object(
                Bucket=R2_BUCKET_NAME,
                Key=old_storage_key
            )
        except Exception:
            pass

    return {
        "message": "Thumbnail uploaded successfully.",
        "schedule_id": item.id,
        "thumbnail_storage_key": item.thumbnail_storage_key,
        "thumbnail_content_type": item.thumbnail_content_type
    }


@router.get("/scheduled-videos/{schedule_id}/thumbnail")
def get_scheduled_thumbnail(
    schedule_id: int,
    db: Session = Depends(get_db)
):
    item = db.get(ScheduledVideo, schedule_id)

    if not item:
        raise HTTPException(
            status_code=404,
            detail="Scheduled video not found."
        )

    if not item.thumbnail_storage_key:
        raise HTTPException(
            status_code=404,
            detail="No thumbnail uploaded for this video."
        )

    try:
        response = r2_client.get_object(
            Bucket=R2_BUCKET_NAME,
            Key=item.thumbnail_storage_key
        )

        image_data = response["Body"].read()

        return Response(
            content=image_data,
            media_type=item.thumbnail_content_type or "image/jpeg",
            headers={"Cache-Control": "no-store"}
        )

    except Exception as error:
        print(f"Thumbnail retrieval failed: {error}")

        raise HTTPException(
            status_code=500,
            detail="Could not retrieve thumbnail from storage."
        )
