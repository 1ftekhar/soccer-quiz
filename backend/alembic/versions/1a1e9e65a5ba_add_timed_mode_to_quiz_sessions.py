"""add timed mode to quiz sessions

Revision ID: 1a1e9e65a5ba
Revises: 83f53dffff82
Create Date: 2026-12-14 23:07:28.774451

Written by hand: autogenerate found the two new columns, but Alembic can't
detect CHECK constraint changes, and the existing rows need care.

What changes:
- quiz_sessions.mode: 'classic' (the old 10-question quizzes) or 'timed'.
- quiz_sessions.deadline_at: when a timed quiz's clock runs out.
- The "at most 10 questions" CHECK is replaced: timed quizzes have no limit.
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '1a1e9e65a5ba'
down_revision: Union[str, Sequence[str], None] = '83f53dffff82'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    # 1. Every quiz that already exists was played with the old rules. Adding
    #    the column with default 'classic' labels all of them in one step...
    op.add_column('quiz_sessions', sa.Column('mode', sa.String(length=10), server_default='classic', nullable=False))
    # ...then new quizzes default to 'timed' from now on.
    op.alter_column('quiz_sessions', 'mode', server_default='timed')
    op.add_column('quiz_sessions', sa.Column('deadline_at', sa.DateTime(timezone=True), nullable=True))

    # 2. Classic quizzes still in progress can't be continued under the new
    #    rules, so close them. They never appear on the timed leaderboard.
    op.execute(
        "UPDATE quiz_sessions "
        "SET status = 'finished', finished_at = now(), current_question_id = NULL, question_served_at = NULL "
        "WHERE status = 'in_progress'"
    )

    # 3. Swap the CHECK constraints.
    op.drop_constraint(op.f('ck_quiz_sessions_questions_answered_range'), 'quiz_sessions', type_='check')
    op.create_check_constraint(op.f('ck_quiz_sessions_questions_answered_not_negative'), 'quiz_sessions', 'questions_answered >= 0')
    op.create_check_constraint(op.f('ck_quiz_sessions_mode'), 'quiz_sessions', "mode IN ('classic', 'timed')")
    op.create_check_constraint(
        op.f('ck_quiz_sessions_timed_has_deadline'), 'quiz_sessions', "mode = 'classic' OR deadline_at IS NOT NULL"
    )


def downgrade() -> None:
    """Downgrade schema.

    Timed quizzes can have more than 10 answers, which the old CHECK forbids.
    NOT VALID adds the constraint for new rows without checking existing
    ones, so going back never deletes anyone's games.
    """
    op.drop_constraint(op.f('ck_quiz_sessions_timed_has_deadline'), 'quiz_sessions', type_='check')
    op.drop_constraint(op.f('ck_quiz_sessions_mode'), 'quiz_sessions', type_='check')
    op.drop_constraint(op.f('ck_quiz_sessions_questions_answered_not_negative'), 'quiz_sessions', type_='check')
    op.execute(
        "ALTER TABLE quiz_sessions ADD CONSTRAINT ck_quiz_sessions_questions_answered_range "
        "CHECK (questions_answered BETWEEN 0 AND 10) NOT VALID"
    )
    op.drop_column('quiz_sessions', 'deadline_at')
    op.drop_column('quiz_sessions', 'mode')
