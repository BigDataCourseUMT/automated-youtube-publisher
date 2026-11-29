
import os
from pathlib import Path

from cryptography.fernet import Fernet
from dotenv import load_dotenv


# Load environment variables from backend/.env
ENV_PATH = Path(__file__).resolve().parent.parent / ".env"
load_dotenv(ENV_PATH)


def get_fernet():
    """Create a Fernet encryption instance using the private environment key."""
    encryption_key = os.getenv("TOKEN_ENCRYPTION_KEY")

    if not encryption_key:
        raise RuntimeError(
            "TOKEN_ENCRYPTION_KEY is missing from the backend .env file."
        )

    return Fernet(encryption_key.encode())


def encrypt_token(token: str) -> str:
    """Encrypt an OAuth token before saving it to the database."""
    encrypted = get_fernet().encrypt(token.encode())
    return encrypted.decode()


def decrypt_token(encrypted_token: str) -> str:
    """Decrypt an OAuth token when it is needed."""
    decrypted = get_fernet().decrypt(encrypted_token.encode())
    return decrypted.decode()
