
from fastapi import FastAPI
import os
from starlette.middleware.sessions import SessionMiddleware

from fastapi.openapi.utils import get_openapi
from fastapi.middleware.cors import CORSMiddleware

from app.routers import (
    projects,
    products,
    images,
    videos,
    scheduled_videos,
    youtube_auth,
    auth
)
from app.database import Base, engine
from app import models


# Create database tables, including the Video table
Base.metadata.create_all(bind=engine)


app = FastAPI(
    title="Automated YouTube Publisher",
    description="Product video scheduling and publishing platform",
    version="1.0.0"
)


# Session configuration
app.add_middleware(
    SessionMiddleware,
    secret_key=os.getenv("OAUTH_STATE_SECRET"),
    same_site="lax",
    https_only=os.getenv(
        "SESSION_HTTPS_ONLY", "false"
    ).lower() == "true",
)


# Allow React frontend to communicate with FastAPI
origins = [
    origin.strip()
    for origin in os.getenv(
        "CORS_ORIGINS",
        "http://localhost:5173,http://127.0.0.1:5173",
    ).split(",")
    if origin.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# Register API routers
app.include_router(projects.router)
app.include_router(products.router)
app.include_router(images.router)
app.include_router(videos.router)
app.include_router(scheduled_videos.router)
app.include_router(youtube_auth.router)
app.include_router(auth.router)


@app.get("/")
def home():
    return {
        "message": "Automated YouTube Publisher API is running"
    }


@app.get("/health")
def health():
    return {
        "status": "healthy"
    }


def custom_openapi():
    if app.openapi_schema:
        return app.openapi_schema

    openapi_schema = get_openapi(
        title=app.title,
        version=app.version,
        description=app.description,
        routes=app.routes,
    )

    # Use OpenAPI 3.0 for Swagger file upload compatibility
    openapi_schema["openapi"] = "3.0.3"

    schemas = openapi_schema.get(
        "components", {}
    ).get("schemas", {})

    for schema in schemas.values():
        properties = schema.get("properties", {})

        for prop in properties.values():

            # Fix single-file upload fields
            if prop.get("contentMediaType") == "application/octet-stream":
                prop.pop("contentMediaType", None)
                prop["format"] = "binary"

            # Fix multiple-file upload fields
            items = prop.get("items", {})

            if items.get("contentMediaType") == "application/octet-stream":
                items.pop("contentMediaType", None)
                items["format"] = "binary"

    app.openapi_schema = openapi_schema

    return app.openapi_schema


app.openapi = custom_openapi
