"""enrich scholarships, profile gender, and align application statuses

Revision ID: 0002_enrich_schema
Revises: 0001_initial
"""
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0002_enrich_schema"
down_revision: str | None = "0001_initial"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column("student_profiles", sa.Column("gender", sa.String(40), nullable=True))

    op.add_column(
        "scholarships",
        sa.Column("provider_type", sa.String(30), nullable=False, server_default="Government"),
    )
    op.create_index("ix_scholarships_provider_type", "scholarships", ["provider_type"])
    op.add_column(
        "scholarships",
        sa.Column("eligible_categories", sa.Text(), nullable=False, server_default=""),
    )
    op.add_column(
        "scholarships",
        sa.Column("eligible_gender", sa.String(30), nullable=False, server_default="All"),
    )
    op.add_column(
        "scholarships",
        sa.Column("official_source", sa.String(120), nullable=False, server_default="Official Portal"),
    )

    # Align legacy application statuses with updated lifecycle names
    op.execute(sa.text("UPDATE applications SET status = 'Planning to Apply' WHERE status = 'Preparing'"))
    op.execute(sa.text("UPDATE applications SET status = 'Applied' WHERE status = 'Submitted'"))


def downgrade() -> None:
    op.execute(sa.text("UPDATE applications SET status = 'Preparing' WHERE status = 'Planning to Apply'"))
    op.execute(sa.text("UPDATE applications SET status = 'Submitted' WHERE status = 'Applied'"))

    op.drop_column("scholarships", "official_source")
    op.drop_column("scholarships", "eligible_gender")
    op.drop_column("scholarships", "eligible_categories")
    op.drop_index("ix_scholarships_provider_type", table_name="scholarships")
    op.drop_column("scholarships", "provider_type")
    op.drop_column("student_profiles", "gender")
