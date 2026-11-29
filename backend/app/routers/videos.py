
import uuid
from pathlib import Path

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Product, Video, ScheduledVideo
from app.storage import r2_client, R2_BUCKET_NAME


router = APIRouter(tags=["Videos"])

# Maximum video size: 500 MB
MAX_VIDEO_SIZE = 500 * 1024 * 1024

# Accepted video formats
ALLOWED_VIDEO_TYPES = {
    "video/mp4",
    "video/webm",
    "video/quicktime",
}


@router.post("/products/{product_id}/videos/")
async def upload_video(
    product_id: int,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
):
    # Check whether the product exists
    product = db.query(Product).filter(
        Product.id == product_id
    ).first()

    if not product:
        raise HTTPException(
            status_code=404,
            detail="Product not found"
        )

    # Validate video format
    if file.content_type not in ALLOWED_VIDEO_TYPES:
        raise HTTPException(
            status_code=400,
            detail="Only MP4, WebM, and MOV videos are allowed"
        )

    # Read video content and check size
    content = await file.read(MAX_VIDEO_SIZE + 1)

    if not content:
        raise HTTPException(
            status_code=400,
            detail="The uploaded file is empty"
        )

    if len(content) > MAX_VIDEO_SIZE:
        raise HTTPException(
            status_code=413,
            detail="Video size must not exceed 500 MB"
        )

    # Generate a unique R2 storage key
    extension = Path(file.filename or "").suffix.lower()

    storage_key = (
        f"product-videos/{product_id}/{uuid.uuid4()}{extension}"
    )

    # Upload video to Cloudflare R2
    try:
        r2_client.put_object(
            Bucket=R2_BUCKET_NAME,
            Key=storage_key,
            Body=content,
            ContentType=file.content_type,
        )

    except Exception as error:
        print(f"R2 upload error: {error}")

        raise HTTPException(
            status_code=502,
            detail="Could not upload video to cloud storage"
        )

    # Save video metadata in PostgreSQL
    video = Video(
        product_id=product_id,
        original_filename=file.filename or "video",
        storage_key=storage_key,
        content_type=file.content_type,
        file_size=len(content),
        status="uploaded",
    )

    try:
        db.add(video)
        db.commit()
        db.refresh(video)

    except Exception:
        db.rollback()

        # Remove the R2 object if database saving fails
        try:
            r2_client.delete_object(
                Bucket=R2_BUCKET_NAME,
                Key=storage_key,
            )
        except Exception as cleanup_error:
            print(f"R2 cleanup error: {cleanup_error}")

        raise HTTPException(
            status_code=500,
            detail="Video uploaded but its database record could not be saved"
        )

    return {
        "message": "Video uploaded successfully",
        "video": {
            "id": video.id,
            "product_id": video.product_id,
            "original_filename": video.original_filename,
            "storage_key": video.storage_key,
            "content_type": video.content_type,
            "file_size": video.file_size,
            "status": video.status,
            "created_at": video.created_at,
        },
    }


# List all videos belonging to a product
@router.get("/products/{product_id}/videos/")
def get_product_videos(
    product_id: int,
    db: Session = Depends(get_db),
):
    # Check whether the product exists
    product = db.query(Product).filter(
        Product.id == product_id
    ).first()

    if not product:
        raise HTTPException(
            status_code=404,
            detail="Product not found"
        )

    videos = (
        db.query(Video)
        .filter(Video.product_id == product_id)
        .order_by(Video.created_at.desc())
        .all()
    )

    return {
        "product_id": product_id,
        "total_videos": len(videos),
        "videos": [
            {
                "id": video.id,
                "original_filename": video.original_filename,
                "content_type": video.content_type,
                "file_size": video.file_size,
                "status": video.status,
                "created_at": video.created_at,
            }
            for video in videos
        ],
    }


# Generate a secure preview URL for a video
@router.get("/videos/{video_id}/preview")
def preview_video(
    video_id: int,
    db: Session = Depends(get_db),
):
    video = db.query(Video).filter(
        Video.id == video_id
    ).first()

    if not video:
        raise HTTPException(
            status_code=404,
            detail="Video not found"
        )

    try:
        preview_url = r2_client.generate_presigned_url(
            "get_object",
            Params={
                "Bucket": R2_BUCKET_NAME,
                "Key": video.storage_key,
            },
            ExpiresIn=3600,
        )

    except Exception as error:
        print(f"R2 preview error: {error}")

        raise HTTPException(
            status_code=502,
            detail="Could not generate video preview URL"
        )

    return {
        "video_id": video.id,
        "original_filename": video.original_filename,
        "preview_url": preview_url,
        "expires_in": 3600,
    }

@router.delete("/videos/{video_id}")
def delete_video(
    video_id: int,
    db: Session = Depends(get_db),
):
    video = db.query(Video).filter(
        Video.id == video_id
    ).first()

    if not video:
        raise HTTPException(
            status_code=404,
            detail="Video not found"
        )

    # Protect scheduled and published video records
    existing_schedule = db.query(ScheduledVideo).filter(
        ScheduledVideo.video_id == video_id
    ).first()

    if existing_schedule:
        raise HTTPException(
            status_code=409,
            detail="This video has a scheduled or published record and cannot be deleted."
        )

    # Delete the video from Cloudflare R2
    try:
        r2_client.delete_object(
            Bucket=R2_BUCKET_NAME,
            Key=video.storage_key,
        )
    except Exception as error:
        print(f"R2 video deletion error: {error}")

        raise HTTPException(
            status_code=502,
            detail="Could not delete video from cloud storage."
        )

    # Delete the database record
    try:
        db.delete(video)
        db.commit()
    except Exception:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail="Video could not be deleted from the database."
        )

    return {
        "message": "Video deleted successfully",
        "video_id": video_id,
    }