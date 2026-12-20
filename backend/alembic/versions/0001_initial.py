"""initial schema

Revision ID: 0001_initial
"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa

revision: str = "0001_initial"
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "users",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("full_name", sa.String(120), nullable=False),
        sa.Column("email", sa.String(255), nullable=False),
        sa.Column("hashed_password", sa.String(255), nullable=False),
        sa.Column("role", sa.String(20), nullable=False),
        sa.Column("created_at", sa.DateTime(), nullable=False),
    )
    op.create_index("ix_users_email", "users", ["email"], unique=True)
    op.create_index("ix_users_role", "users", ["role"])

    op.create_table(
        "scholarships",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("title", sa.String(255), nullable=False),
        sa.Column("organization", sa.String(255), nullable=False),
        sa.Column("description", sa.Text(), nullable=False),
        sa.Column("amount", sa.Float(), nullable=False),
        sa.Column("education_level", sa.String(80), nullable=False),
        sa.Column("eligible_courses", sa.Text(), nullable=False),
        sa.Column("eligible_states", sa.Text(), nullable=False),
        sa.Column("maximum_income", sa.Float()),
        sa.Column("minimum_percentage", sa.Float()),
        sa.Column("eligibility_details", sa.Text(), nullable=False),
        sa.Column("required_documents", sa.Text(), nullable=False),
        sa.Column("application_deadline", sa.Date()),
        sa.Column("official_url", sa.String(500), nullable=False),
        sa.Column("verification_status", sa.String(40), nullable=False),
        sa.Column("last_verified_at", sa.Date()),
        sa.Column("is_published", sa.Boolean(), nullable=False),
        sa.Column("featured", sa.Boolean(), nullable=False),
        sa.Column("created_at", sa.DateTime(), nullable=False),
    )
    op.create_index("ix_scholarships_title", "scholarships", ["title"])

    op.create_table(
        "student_profiles",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("college", sa.String(255)),
        sa.Column("course", sa.String(120)),
        sa.Column("education_level", sa.String(80)),
        sa.Column("study_year", sa.Integer()),
        sa.Column("state", sa.String(100)),
        sa.Column("annual_income", sa.Float()),
        sa.Column("academic_percentage", sa.Float()),
        sa.Column("scholarship_category", sa.String(100)),
    )
    op.create_index("ix_student_profiles_user_id", "student_profiles", ["user_id"], unique=True)

    op.create_table(
        "saved_scholarships",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("scholarship_id", sa.Integer(), sa.ForeignKey("scholarships.id"), nullable=False),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.UniqueConstraint("user_id", "scholarship_id", name="uq_saved_user_scholarship"),
    )
    op.create_index("ix_saved_scholarships_user_id", "saved_scholarships", ["user_id"])
    op.create_index("ix_saved_scholarships_scholarship_id", "saved_scholarships", ["scholarship_id"])

    op.create_table(
        "applications",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("scholarship_id", sa.Integer(), sa.ForeignKey("scholarships.id"), nullable=False),
        sa.Column("status", sa.String(40), nullable=False),
        sa.Column("application_date", sa.Date()),
        sa.Column("notes", sa.Text()),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.Column("updated_at", sa.DateTime(), nullable=False),
        sa.UniqueConstraint("user_id", "scholarship_id", name="uq_application_user_scholarship"),
    )
    op.create_index("ix_applications_user_id", "applications", ["user_id"])
    op.create_index("ix_applications_scholarship_id", "applications", ["scholarship_id"])


def downgrade() -> None:
    op.drop_index("ix_applications_scholarship_id", table_name="applications")
    op.drop_index("ix_applications_user_id", table_name="applications")
    op.drop_table("applications")
    op.drop_index("ix_saved_scholarships_scholarship_id", table_name="saved_scholarships")
    op.drop_index("ix_saved_scholarships_user_id", table_name="saved_scholarships")
    op.drop_table("saved_scholarships")
    op.drop_index("ix_student_profiles_user_id", table_name="student_profiles")
    op.drop_table("student_profiles")
    op.drop_index("ix_scholarships_title", table_name="scholarships")
    op.drop_table("scholarships")
    op.drop_index("ix_users_role", table_name="users")
    op.drop_index("ix_users_email", table_name="users")
    op.drop_table("users")
