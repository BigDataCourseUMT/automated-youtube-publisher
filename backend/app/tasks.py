
import logging
from datetime import datetime, timezone

from sqlalchemy import update

from app.celery_app import celery_app
from app.database import SessionLocal
from app.models import ScheduledVideo
from app.youtube_service import publish_scheduled_video

logger = logging.getLogger(__name__)


@celery_app.task(name="app.tasks.test_task")
def test_task():
    return {
        "message": "Celery is working successfully!",
        "status": "success",
    }


@celery_app.task(name="app.tasks.publish_scheduled_video_task")
def publish_scheduled_video_task(scheduled_video_id: int):
    db = SessionLocal()

    try:
        scheduled_video = (
            db.query(ScheduledVideo)
            .filter(ScheduledVideo.id == scheduled_video_id)
            .first()
        )

        if not scheduled_video:
            raise ValueError(
                f"Scheduled video {scheduled_video_id} was not found."
            )

        if scheduled_video.status != "pending":
            return {
                "status": "skipped",
                "message": "Video is not pending publication.",
            }

        result = publish_scheduled_video(
            db,
            scheduled_video_id,
        )

        logger.info(
            "Video %s published successfully.",
            scheduled_video_id,
        )

        return result

    except Exception as exc:
        db.rollback()

        scheduled_video = (
            db.query(ScheduledVideo)
            .filter(ScheduledVideo.id == scheduled_video_id)
            .first()
        )

        if scheduled_video:
            scheduled_video.status = "failed"
            scheduled_video.error_message = str(exc)[:2000]
            db.commit()

        logger.exception(
            "Failed to publish scheduled video %s",
            scheduled_video_id,
        )

        raise

    finally:
        db.close()


@celery_app.task(name="app.tasks.check_due_scheduled_videos")
def check_due_scheduled_videos():
    db = SessionLocal()

    try:
        now = datetime.now(timezone.utc)

        claim_statement = (
            update(ScheduledVideo)
            .where(
                ScheduledVideo.status == "scheduled",
                ScheduledVideo.scheduled_at <= now,
            )
            .values(status="pending")
            .returning(ScheduledVideo.id)
        )

        result = db.execute(claim_statement)
        claimed_video_ids = list(result.scalars().all())

        db.commit()

        for scheduled_video_id in claimed_video_ids:
            publish_scheduled_video_task.delay(scheduled_video_id)

        if claimed_video_ids:
            logger.info(
                "Claimed and queued %s due video(s): %s",
                len(claimed_video_ids),
                claimed_video_ids,
            )
        else:
            logger.info("No scheduled videos are due yet.")

        return {
            "checked_at": now.isoformat(),
            "claimed_count": len(claimed_video_ids),
            "claimed_video_ids": claimed_video_ids,
        }

    except Exception:
        db.rollback()
        logger.exception("Scheduled video check failed.")
        raise

    finally:
        db.close()
