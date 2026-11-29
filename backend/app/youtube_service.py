import os
import tempfile
from datetime import timezone
from io import BytesIO

from google.oauth2.credentials import Credentials
from google.auth.transport.requests import Request
from googleapiclient.discovery import build
from googleapiclient.http import MediaIoBaseUpload

from app.models import ScheduledVideo, YouTubeAccount
from app.security import encrypt_token, decrypt_token
from app.storage import r2_client, R2_BUCKET_NAME


def publish_scheduled_video(db, scheduled_video_id: int):
    """Upload a scheduled video from Cloudflare R2 to YouTube."""

    scheduled_video = (
        db.query(ScheduledVideo)
        .filter(ScheduledVideo.id == scheduled_video_id)
        .first()
    )

    if not scheduled_video:
        raise ValueError("Scheduled video was not found.")

    if not scheduled_video.video:
        raise ValueError("The scheduled video file was not found.")

    video = scheduled_video.video

    # Get the connected YouTube account.
    account = (
        db.query(YouTubeAccount)
        .order_by(YouTubeAccount.id.asc())
        .first()
    )

    if not account:
        raise ValueError("No YouTube account is connected.")

    # Google authentication expects a timezone-naive UTC expiry.
    token_expiry = account.token_expiry

    if token_expiry and token_expiry.tzinfo is not None:
        token_expiry = token_expiry.astimezone(
            timezone.utc
        ).replace(tzinfo=None)

    # Decrypt the saved OAuth tokens.
    credentials = Credentials(
        token=decrypt_token(account.access_token_encrypted),
        refresh_token=decrypt_token(account.refresh_token_encrypted),
        token_uri="https://oauth2.googleapis.com/token",
        client_id=os.getenv("GOOGLE_CLIENT_ID"),
        client_secret=os.getenv("GOOGLE_CLIENT_SECRET"),
        scopes=account.scopes,
        expiry=token_expiry,
    )

    # Refresh the access token if necessary.
    if credentials.expired or not credentials.valid:
        credentials.refresh(Request())

        account.access_token_encrypted = encrypt_token(
            credentials.token
        )

        if credentials.refresh_token:
            account.refresh_token_encrypted = encrypt_token(
                credentials.refresh_token
            )

        account.token_expiry = credentials.expiry
        db.commit()

    youtube = build(
        "youtube",
        "v3",
        credentials=credentials,
        cache_discovery=False,
    )

    # Download the video from Cloudflare R2.
    with tempfile.SpooledTemporaryFile(
        max_size=100 * 1024 * 1024
    ) as video_file:

        r2_client.download_fileobj(
            R2_BUCKET_NAME,
            video.storage_key,
            video_file,
        )

        video_file.seek(0)

        media = MediaIoBaseUpload(
            video_file,
            mimetype=video.content_type,
            chunksize=8 * 1024 * 1024,
            resumable=True,
        )

        # Prepare YouTube video information.
        request_body = {
            "snippet": {
                "title": scheduled_video.title,
                "description": scheduled_video.description or "",
                "tags": scheduled_video.tags or [],
                "categoryId": "22",
            },
            "status": {
                "privacyStatus": scheduled_video.visibility,
            },
        }

        # Upload the video.
        response = youtube.videos().insert(
            part="snippet,status",
            body=request_body,
            media_body=media,
        ).execute()

    # Save the successful publishing information.
    youtube_video_id = response["id"]


    # Upload the custom thumbnail to YouTube, if one exists.
    thumbnail_status = "not_provided"

    if scheduled_video.thumbnail_storage_key:
        try:
            thumbnail_file = BytesIO()

            r2_client.download_fileobj(
                R2_BUCKET_NAME,
                scheduled_video.thumbnail_storage_key,
                thumbnail_file,
            )

            thumbnail_file.seek(0)

            thumbnail_media = MediaIoBaseUpload(
                thumbnail_file,
                mimetype=scheduled_video.thumbnail_content_type
                or "image/jpeg",
                resumable=False,
            )

            youtube.thumbnails().set(
                videoId=youtube_video_id,
                media_body=thumbnail_media,
            ).execute()

            thumbnail_status = "uploaded"
            thumbnail_file.close()

        except Exception as thumbnail_error:
            thumbnail_status = "failed"
            print(
                f"Thumbnail upload failed for YouTube video "
                f"{youtube_video_id}: {thumbnail_error}"
            )


    scheduled_video.youtube_video_id = youtube_video_id
    scheduled_video.published_url = (
        f"https://www.youtube.com/watch?v={youtube_video_id}"
    )
    scheduled_video.status = "published"
    scheduled_video.error_message = None

    db.commit()

    return {
        "status": "published",
        "youtube_video_id": youtube_video_id,
        "published_url": scheduled_video.published_url,
        "thumbnail_status": thumbnail_status,
    }
