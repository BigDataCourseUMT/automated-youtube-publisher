import logging
logger = logging.getLogger(__name__)
import os
import secrets
from pathlib import Path

from dotenv import load_dotenv
from fastapi import APIRouter, HTTPException, Request, Depends
from fastapi.responses import RedirectResponse
from sqlalchemy.orm import Session
from itsdangerous import BadSignature, URLSafeTimedSerializer

from google_auth_oauthlib.flow import Flow
from googleapiclient.discovery import build

from app.database import get_db
from app.models import YouTubeAccount
from app.security import encrypt_token, decrypt_token



# Load backend environment variables
ENV_PATH = Path(__file__).resolve().parents[2] / ".env"
load_dotenv(ENV_PATH)

router = APIRouter(
    prefix="/auth/youtube",
    tags=["YouTube Authentication"],
)


GOOGLE_CLIENT_ID = os.getenv("GOOGLE_CLIENT_ID")
GOOGLE_CLIENT_SECRET = os.getenv("GOOGLE_CLIENT_SECRET")
GOOGLE_REDIRECT_URI = os.getenv("GOOGLE_REDIRECT_URI")
OAUTH_STATE_SECRET = os.getenv("OAUTH_STATE_SECRET")

YOUTUBE_SCOPES = [
    "https://www.googleapis.com/auth/youtube.upload",
    "https://www.googleapis.com/auth/youtube.readonly",
]


def get_oauth_serializer():
    """Create a serializer for signing and validating OAuth state."""
    if not OAUTH_STATE_SECRET:
        raise RuntimeError("OAUTH_STATE_SECRET is missing from backend/.env")

    return URLSafeTimedSerializer(
        OAUTH_STATE_SECRET,
        salt="youtube-oauth-state",
    )



def create_google_flow(state=None, code_verifier=None):
    """Create a Google OAuth flow with PKCE support."""

    if not all([
        GOOGLE_CLIENT_ID,
        GOOGLE_CLIENT_SECRET,
        GOOGLE_REDIRECT_URI,
    ]):
        raise RuntimeError("Google OAuth configuration is incomplete.")

    client_config = {
        "web": {
            "client_id": GOOGLE_CLIENT_ID,
            "client_secret": GOOGLE_CLIENT_SECRET,
            "auth_uri": "https://accounts.google.com/o/oauth2/auth",
            "token_uri": "https://oauth2.googleapis.com/token",
            "redirect_uris": [GOOGLE_REDIRECT_URI],
        }
    }

    flow = Flow.from_client_config(
        client_config,
        scopes=YOUTUBE_SCOPES,
        state=state,
        code_verifier=code_verifier,
        autogenerate_code_verifier=(code_verifier is None),
    )

    flow.redirect_uri = GOOGLE_REDIRECT_URI
    return flow



def create_oauth_state():
    """Generate a signed, unpredictable OAuth state value."""
    nonce = secrets.token_urlsafe(32)

    return get_oauth_serializer().dumps({
        "nonce": nonce,
    })


def validate_oauth_state(state: str):
    """Validate the signed OAuth state and its expiration."""
    try:
        return get_oauth_serializer().loads(
            state,
            max_age=600,
        )
    except BadSignature:
        raise HTTPException(
            status_code=400,
            detail="Invalid or expired OAuth state.",
        )


@router.get("/connect")
def connect_youtube(request: Request):
    """Redirect the user to Google's authorization page."""

    try:
        state = create_oauth_state()

        # Store the state in the browser's signed session cookie.
        request.session["youtube_oauth_state"] = state

        flow = create_google_flow()

        authorization_url, _ = flow.authorization_url(
            state=state,
            access_type="offline",
            include_granted_scopes="true",
            prompt="select_account consent",
        )

        # Preserve the PKCE verifier for the callback.
        request.session["youtube_oauth_code_verifier"] = (
            flow.code_verifier
        )

        return RedirectResponse(
            url=authorization_url,
            status_code=302,
        )

    except Exception:
        raise HTTPException(
            status_code=500,
            detail="Could not start Google OAuth.",
        )



@router.get("/callback")
def youtube_callback(
    request: Request,
    state: str,
    db: Session = Depends(get_db),
):
    """Complete Google OAuth and save the connected YouTube account."""

    # Validate that this callback belongs to the browser session.
    expected_state = request.session.pop(
        "youtube_oauth_state",
        None,
    )

    code_verifier = request.session.pop(
        "youtube_oauth_code_verifier",
        None,
    )

    logger.info(
    "OAuth session diagnostic: session_state_present=%s, "
    "returned_state_present=%s, states_match=%s",
    bool(expected_state),
    bool(state),
    bool(
        expected_state
        and secrets.compare_digest(expected_state, state)
    ),
)

    if (
        not expected_state
        or not code_verifier
        or not secrets.compare_digest(expected_state, state)
    ):
        raise HTTPException(
            status_code=400,
            detail="OAuth state mismatch. Please connect again.",
        )

    validate_oauth_state(state)

    if request.query_params.get("error"):
        raise HTTPException(
            status_code=400,
            detail="Google authorization was denied or cancelled.",
        )

    authorization_code = request.query_params.get("code")

    if not authorization_code:
        raise HTTPException(
            status_code=400,
            detail="Google did not return an authorization code.",
        )

    try:
        # Exchange the authorization code for Google credentials.
        flow = create_google_flow(
    state=state,
    code_verifier=code_verifier,
)
        flow.fetch_token(code=authorization_code)
        credentials = flow.credentials

        if not credentials.token:
            raise HTTPException(
                status_code=400,
                detail="Google did not provide an access token.",
            )

        # Retrieve the authenticated YouTube channel.
        youtube = build(
            "youtube",
            "v3",
            credentials=credentials,
            cache_discovery=False,
        )

        response = youtube.channels().list(
            part="snippet",
            mine=True,
        ).execute()

        channels = response.get("items", [])

        if not channels:
            raise HTTPException(
                status_code=404,
                detail="No YouTube channel was found for this account.",
            )

        channel = channels[0]
        channel_id = channel["id"]
        snippet = channel.get("snippet", {})

        channel_title = snippet.get("title")
        thumbnails = snippet.get("thumbnails", {})

        thumbnail_url = (
            thumbnails.get("high", {}).get("url")
            or thumbnails.get("default", {}).get("url")
        )

        # Find an existing record if this channel was connected before.
        account = (
            db.query(YouTubeAccount)
            .filter(YouTubeAccount.channel_id == channel_id)
            .first()
        )

        # Preserve an existing refresh token if Google doesn't issue
        # a new one during reconnection.
        refresh_token = credentials.refresh_token

        if not refresh_token and account:
            refresh_token = (
                decrypt_token(account.refresh_token_encrypted)
                if account.refresh_token_encrypted
                else None
            )

        if not refresh_token:
            raise HTTPException(
                status_code=400,
                detail=(
                    "Google did not provide a refresh token. "
                    "Please revoke the existing app permission in your "
                    "Google Account and reconnect."
                ),
            )

        if account is None:
            account = YouTubeAccount(
                channel_id=channel_id,
            )

        # Encrypt tokens before saving them.
        account.access_token_encrypted = encrypt_token(
            credentials.token
        )

        account.refresh_token_encrypted = encrypt_token(
            refresh_token
        )

        account.channel_title = channel_title
        account.channel_thumbnail_url = thumbnail_url
        account.token_expiry = credentials.expiry
        account.scopes = credentials.scopes or YOUTUBE_SCOPES

        db.add(account)
        db.commit()
        db.refresh(account)

        return {
            "message": "YouTube account connected successfully!",
            "channel_id": account.channel_id,
            "channel_title": account.channel_title,
            "channel_thumbnail_url": account.channel_thumbnail_url,
            "account_id": account.id,
            "tokens_encrypted": True,
        }

    except HTTPException:
        db.rollback()
        raise

    except Exception:
        db.rollback()
        logger.exception("YouTube OAuth callback failed")
        raise HTTPException(
            status_code=400,
            detail="YouTube connection failed. Check backend logs.",
        )


@router.get("/accounts")
def get_youtube_accounts(
    db: Session = Depends(get_db),
):
    """Return connected YouTube accounts without exposing tokens."""

    accounts = (
        db.query(YouTubeAccount)
        .order_by(YouTubeAccount.id.asc())
        .all()
    )

    return {
        "accounts": [
            {
                "id": account.id,
                "channel_id": account.channel_id,
                "channel_title": account.channel_title,
                "channel_thumbnail_url": account.channel_thumbnail_url,
                "created_at": account.created_at,
            }
            for account in accounts
        ]
    }
