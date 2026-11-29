
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


# ==========================================
# PROJECT SCHEMAS
# ==========================================

class ProjectCreate(BaseModel):
    name: str = Field(
        min_length=1,
        max_length=150
    )
    description: str | None = None


class ProjectUpdate(BaseModel):
    name: str | None = Field(
        default=None,
        min_length=1,
        max_length=150
    )
    description: str | None = None


class ProjectResponse(BaseModel):
    id: int
    name: str
    description: str | None
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


# ==========================================
# PRODUCT SCHEMAS
# ==========================================

# Data required when creating a product
class ProductCreate(BaseModel):
    name: str = Field(
        min_length=1,
        max_length=200
    )

    title: str | None = Field(
        default=None,
        max_length=250
    )

    description: str | None = None


# Data accepted when updating a product
class ProductUpdate(BaseModel):
    name: str | None = Field(
        default=None,
        min_length=1,
        max_length=200
    )

    title: str | None = Field(
        default=None,
        max_length=250
    )

    description: str | None = None


# Data returned by the API
class ProductResponse(BaseModel):
    id: int
    project_id: int
    name: str
    title: str | None
    description: str | None
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)



# ==========================================
# PRODUCT IMAGE SCHEMA
# ==========================================

class ProductImageResponse(BaseModel):
    id: int
    product_id: int
    original_filename: str
    content_type: str
    file_size: int
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)
