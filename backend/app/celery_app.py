
import os

from celery import Celery
from celery.schedules import schedule

celery_app = Celery(
    "automated_youtube_publisher",
    broker=os.getenv(
        "CELERY_BROKER_URL",
        "redis://localhost:6379/0",
    ),
    backend=os.getenv(
        "CELERY_RESULT_BACKEND",
        "redis://localhost:6379/1",
    ),
    include=["app.tasks"],
)

celery_app.conf.update(
    timezone="Asia/Karachi",
    enable_utc=True,
    task_serializer="json",
    accept_content=["json"],
    result_serializer="json",
    task_track_started=True,
    beat_schedule={
        "check-due-videos-every-30-seconds": {
            "task": "app.tasks.check_due_scheduled_videos",
            "schedule": schedule(run_every=30.0),
        },
    },
)
