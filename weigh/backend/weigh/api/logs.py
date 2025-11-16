import logging
import uuid
from django.db import transaction
from ninja import Field, Router, Schema, ModelSchema
from weigh.models.operations import Log
from weigh.security import device_auth
from weigh.types import Request
from weigh.utils.schema import DecimalStr
from weigh.utils.rx import Checkpoint, pull_by_modified


router = Router(auth=device_auth)
logger = logging.getLogger(__name__)


class LogOut(ModelSchema):
    id: uuid.UUID

    weight_0: DecimalStr
    weight_1: DecimalStr | None

    created: int

    class Meta:
        model = Log
        exclude = ("modified",)

    @staticmethod
    def resolve_created(instance: Log) -> int:
        return instance.created_ts


class PullLogOut(Schema):
    documents: list[LogOut]
    checkpoint: Checkpoint | None


# TODO: Handle deletes.
# This is a POST request instead of GET so checkpoint objects can be passed easier.
@router.post(
    "/pull/",
    operation_id="pull-logs",
    response=PullLogOut,
)
def pull_logs(
    request: Request,
    batch_size: int,
    checkpoint: Checkpoint | None = None,
):
    return pull_by_modified(
        q=request.auth.logs.all(),
        checkpoint=checkpoint,
        batch_size=batch_size,
    )


class PushLogStateSchema(Schema):
    id: uuid.UUID

    route: str | None = None
    company: str | None = None
    material: str | None = None

    vehicle_number: str
    weight_0: DecimalStr
    weight_1: DecimalStr | None = None

    created: int


class PushLogItemSchema(Schema):
    assumed_state: PushLogStateSchema | None = Field(..., alias="assumedMasterState")
    new_state: PushLogStateSchema = Field(..., alias="newDocumentState")


@router.post(
    "/push/",
    operation_id="push-logs",
    response=list[PushLogStateSchema],
)
def push_logs(
    request: Request,
    items: list[PushLogItemSchema],
):
    """
    Accept the updates and returns the conflicts.
    https://rxdb.info/replication-http.html#implement-the-push-endpoint
    """
    conflicts: list[PushLogStateSchema] = []

    with transaction.atomic():
        for item in items:
            # Get the remote document, if not, create one.
            try:
                log = request.auth.logs.get(id=item.new_state.id)
            except Log.DoesNotExist:
                logger.info("creating log item: %s", item.new_state.id)
                log = Log.objects.create(
                    id=item.new_state.id,
                    device=request.auth,

                    route=item.new_state.route,
                    company=item.new_state.company,
                    material=item.new_state.material,

                    vehicle_number=item.new_state.vehicle_number,
                    weight_0=item.new_state.weight_0,
                    weight_1=item.new_state.weight_1,
                )
                continue

            # Compare it with the assumed state from rx. If it does not match,
            # something was updated somewhere. So, return the conflicted document.
            current = PushLogStateSchema(
                id=log.id,
                created=log.created_ts,

                route=log.route,
                company=log.company,
                material=log.material,

                vehicle_number=log.vehicle_number,
                weight_0=log.weight_0,
                weight_1=log.weight_1,
            )
            if (
                item.assumed_state
                and item.assumed_state.model_dump_json() != current.model_dump_json()
            ):
                logger.info("conflicting log item: %s", log.id)
                conflicts.append(current)
                continue

            # Otherwise, update the local instance of the document.
            log.route = item.new_state.route
            log.company = item.new_state.company
            log.material = item.new_state.material

            log.vehicle_number = item.new_state.vehicle_number
            log.weight_0 = item.new_state.weight_0
            log.weight_1 = item.new_state.weight_1

            logger.info("updating log item: %s", log.id)
            log.save()

    logger.info("push complete")
    return conflicts
