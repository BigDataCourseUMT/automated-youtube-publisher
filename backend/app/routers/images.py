
import uuid
from fastapi.responses import FileResponse
from pathlib import Path

from fastapi import (
    APIRouter,
    Depends,
    File,
    HTTPException,
    UploadFile,
)
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Product, ProductImage
from app.schemas import ProductImageResponse


router = APIRouter(tags=["Product Images"])

# Local image storage directory
UPLOAD_DIR = Path("uploads/product_images")
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

# Allowed image formats
ALLOWED_TYPES = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
}

# Maximum size: 5 MB per image
MAX_FILE_SIZE = 5 * 1024 * 1024


@router.post(
    "/products/{product_id}/images/",
    response_model=list[ProductImageResponse],
    status_code=201
)
async def upload_product_images(
    product_id: int,
    files: list[UploadFile] = File(
        ...,
        description="Select one or more image files"
    ),
    db: Session = Depends(get_db)
):
    # Check whether product exists
    product = db.query(Product).filter(
        Product.id == product_id
    ).first()

    if not product:
        raise HTTPException(
            status_code=404,
            detail="Product not found"
        )

    if not files:
        raise HTTPException(
            status_code=400,
            detail="Please upload at least one image"
        )

    saved_paths = []
    created_records = []

    try:
        for file in files:
            content_type = (file.content_type or "").lower()

            if content_type not in ALLOWED_TYPES:
                raise HTTPException(
                    status_code=400,
                    detail=f"Unsupported image format: {file.filename}"
                )

            # Read at most 5 MB + 1 byte to detect oversized files
            file_content = await file.read(MAX_FILE_SIZE + 1)

            if not file_content:
                raise HTTPException(
                    status_code=400,
                    detail=f"Empty image file: {file.filename}"
                )

            if len(file_content) > MAX_FILE_SIZE:
                raise HTTPException(
                    status_code=400,
                    detail=f"Image exceeds 5 MB: {file.filename}"
                )

            # Verify actual image content with Pillow
            from PIL import Image
            from io import BytesIO

            try:
                with Image.open(BytesIO(file_content)) as image:
                    image.verify()
            except Exception:
                raise HTTPException(
                    status_code=400,
                    detail=f"Invalid image file: {file.filename}"
                )

            # Generate a unique filename
            extension = ALLOWED_TYPES[content_type]
            unique_filename = f"{uuid.uuid4().hex}{extension}"

            storage_path = UPLOAD_DIR / unique_filename

            # Save image locally
            storage_path.write_bytes(file_content)
            saved_paths.append(storage_path)

            # Save image metadata in PostgreSQL
            image_record = ProductImage(
                product_id=product_id,
                original_filename=Path(file.filename or "image").name,
                storage_key=str(storage_path),
                content_type=content_type,
                file_size=len(file_content)
            )

            db.add(image_record)
            created_records.append(image_record)

        db.commit()

        for record in created_records:
            db.refresh(record)

        return created_records

    except Exception:
        db.rollback()

        # Remove files if the database operation fails
        for path in saved_paths:
            path.unlink(missing_ok=True)

        raise

    finally:
        for file in files:
            await file.close()


@router.get(
    "/products/{product_id}/images/",
    response_model=list[ProductImageResponse]
)
def get_product_images(
    product_id: int,
    db: Session = Depends(get_db)
):
    product = db.query(Product).filter(
        Product.id == product_id
    ).first()

    if not product:
        raise HTTPException(
            status_code=404,
            detail="Product not found"
        )

    return db.query(ProductImage).filter(
        ProductImage.product_id == product_id
    ).all()



@router.get("/images/{image_id}/file")
def get_product_image_file(
    image_id: int,
    db: Session = Depends(get_db)
):
    image = db.query(ProductImage).filter(
        ProductImage.id == image_id
    ).first()

    if not image:
        raise HTTPException(status_code=404, detail="Image not found")

    image_path = Path(image.storage_key.replace("\\", "/"))
    image_path = image_path.resolve()

    if not image_path.is_file():
        raise HTTPException(status_code=404, detail="Image file not found")

    return FileResponse(
        path=str(image_path),
        media_type=image.content_type,
        content_disposition_type="inline"
    )