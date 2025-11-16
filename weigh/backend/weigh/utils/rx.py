import datetime
from ninja import Schema
from django.db.models import QuerySet
from django.utils import timezone


class Checkpoint(Schema):
    timestamp: str


# RxDB Pull
# https://rxdb.info/replication-http.html#implement-the-pull-endpoint
def pull_by_modified(q: QuerySet, checkpoint: Checkpoint | None, batch_size: int):
    """
    A method that implements the RxDB pull endpoint protocol for
    a given TimeStampedModel queryset.
    """
    # If two entries have the exact same sub-second modified timestamp,
    # we might missing pushing it. But, that is not something we need to
    # worry in this case.
    q = q.order_by("modified")
    if checkpoint:
        q = q.filter(
            modified__gt=timezone.localtime(
                datetime.datetime.fromtimestamp(
                    float(checkpoint.timestamp),
                    datetime.timezone.utc,
                ),
            ),
        )

    items = list(q[:batch_size])
    if not items:
        return {
            "documents": items,
            "checkpoint": checkpoint or None,
        }

    last = items[-1]
    return {
        "checkpoint": {
            "timestamp": str(last.modified.timestamp()),
        },
        "documents": items,
    }
