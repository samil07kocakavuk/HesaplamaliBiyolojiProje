from src.backend.app.models import Comment
from src.backend.app.services.aggregate import dedupe_comments


def test_dedupe_comments_removes_short_duplicate_and_missing_url() -> None:
    comments = [
        Comment(source="trakt", text="A" * 50, url="https://trakt.tv/comments/1"),
        Comment(source="trakt", text="A" * 50, url="https://trakt.tv/comments/2"),
        Comment(source="tmdb", text="short", url="https://example.com/1"),
        Comment(source="youtube", text="B" * 50, url=""),
    ]

    result = dedupe_comments(comments)

    assert len(result) == 1
    assert result[0].url == "https://trakt.tv/comments/1"
