
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Product, Project
from app.schemas import (
    ProductCreate,
    ProductUpdate,
    ProductResponse,
)


router = APIRouter(tags=["Products"])


# ==========================================
# CREATE PRODUCT
# ==========================================

@router.post(
    "/projects/{project_id}/products/",
    response_model=ProductResponse,
    status_code=status.HTTP_201_CREATED
)
def create_product(
    project_id: int,
    product_data: ProductCreate,
    db: Session = Depends(get_db)
):
    # Check whether the project exists
    project = db.query(Project).filter(
        Project.id == project_id
    ).first()

    if not project:
        raise HTTPException(
            status_code=404,
            detail="Project not found"
        )

    # Create the product
    new_product = Product(
        project_id=project_id,
        name=product_data.name,
        title=product_data.title,
        description=product_data.description
    )

    db.add(new_product)
    db.commit()
    db.refresh(new_product)

    return new_product


# ==========================================
# GET ALL PRODUCTS IN A PROJECT
# ==========================================

@router.get(
    "/projects/{project_id}/products/",
    response_model=list[ProductResponse]
)
def get_project_products(
    project_id: int,
    db: Session = Depends(get_db)
):
    project = db.query(Project).filter(
        Project.id == project_id
    ).first()

    if not project:
        raise HTTPException(
            status_code=404,
            detail="Project not found"
        )

    products = db.query(Product).filter(
        Product.project_id == project_id
    ).all()

    return products


# ==========================================
# GET ONE PRODUCT
# ==========================================

@router.get(
    "/products/{product_id}",
    response_model=ProductResponse
)
def get_product(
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

    return product


# ==========================================
# UPDATE PRODUCT
# ==========================================

@router.put(
    "/products/{product_id}",
    response_model=ProductResponse
)
def update_product(
    product_id: int,
    product_data: ProductUpdate,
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

    update_data = product_data.model_dump(
        exclude_unset=True
    )

    if update_data.get("name") is None and "name" in update_data:
        raise HTTPException(
            status_code=422,
            detail="Product name cannot be empty"
        )

    for key, value in update_data.items():
        setattr(product, key, value)

    db.commit()
    db.refresh(product)

    return product


# ==========================================
# DELETE PRODUCT
# ==========================================

@router.delete(
    "/products/{product_id}",
    status_code=status.HTTP_204_NO_CONTENT
)
def delete_product(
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

    db.delete(product)
    db.commit()

    return None
