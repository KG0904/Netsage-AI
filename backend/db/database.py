"""
SQLite database setup for NetSage AI.
Stores human review records using aiosqlite (async).
"""

import aiosqlite
import json
import os
from datetime import datetime
from typing import List, Optional
from models.schemas import ReviewRecord, ReviewRequest

DB_PATH = os.path.join(os.path.dirname(__file__), "..", "netsage.db")


async def init_db():
    """Initialize the SQLite database and create tables if they don't exist."""
    async with aiosqlite.connect(DB_PATH) as db:
        await db.execute("""
            CREATE TABLE IF NOT EXISTS reviews (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                diagnosis_id TEXT NOT NULL,
                case_id TEXT,
                ai_root_cause TEXT,
                ai_confidence TEXT,
                decision TEXT NOT NULL,
                corrected_root_cause TEXT,
                corrected_explanation TEXT,
                corrected_fix TEXT,
                reviewer_notes TEXT,
                rejection_reason TEXT,
                reviewer_id TEXT DEFAULT 'anonymous',
                timestamp TEXT NOT NULL
            )
        """)
        await db.commit()


async def save_review(review: ReviewRequest) -> int:
    """Save a human review decision to the database. Returns the new row ID."""
    timestamp = datetime.utcnow().isoformat()
    async with aiosqlite.connect(DB_PATH) as db:
        cursor = await db.execute("""
            INSERT INTO reviews 
            (diagnosis_id, case_id, ai_root_cause, ai_confidence, decision,
             corrected_root_cause, corrected_explanation, corrected_fix,
             reviewer_notes, rejection_reason, reviewer_id, timestamp)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, (
            review.diagnosis_id,
            review.case_id,
            review.ai_root_cause,
            review.ai_confidence,
            review.decision.value,
            review.corrected_root_cause,
            review.corrected_explanation,
            review.corrected_fix,
            review.reviewer_notes,
            review.rejection_reason,
            review.reviewer_id or "anonymous",
            timestamp
        ))
        await db.commit()
        return cursor.lastrowid


async def get_all_reviews(limit: int = 100) -> List[ReviewRecord]:
    """Retrieve all review records ordered by most recent."""
    async with aiosqlite.connect(DB_PATH) as db:
        db.row_factory = aiosqlite.Row
        cursor = await db.execute(
            "SELECT * FROM reviews ORDER BY id DESC LIMIT ?", (limit,)
        )
        rows = await cursor.fetchall()
        return [ReviewRecord(**dict(row)) for row in rows]


async def get_review_stats() -> dict:
    """Get aggregate statistics for the dashboard."""
    async with aiosqlite.connect(DB_PATH) as db:
        # Total reviews
        cursor = await db.execute("SELECT COUNT(*) FROM reviews")
        total = (await cursor.fetchone())[0]

        # By decision
        cursor = await db.execute(
            "SELECT decision, COUNT(*) as cnt FROM reviews GROUP BY decision"
        )
        rows = await cursor.fetchall()
        by_decision = {row[0]: row[1] for row in rows}

        accepted = by_decision.get("Accepted", 0)
        agreement_rate = round((accepted / total * 100), 1) if total > 0 else 0.0

        return {
            "total_reviews": total,
            "accepted_count": accepted,
            "edited_count": by_decision.get("Edited", 0),
            "rejected_count": by_decision.get("Rejected", 0),
            "agreement_rate": agreement_rate,
            "reviews_by_decision": by_decision
        }
