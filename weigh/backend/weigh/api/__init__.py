from ninja import NinjaAPI
from weigh.api.devices import router as devices_router
from weigh.api.logs import router as logs_router
from weigh.api.options import router as options_router
from weigh.api.vehicles import router as vehicles_router


api = NinjaAPI()
api.add_router("/devices/", devices_router)
api.add_router("/logs/", logs_router)
api.add_router("/options/", options_router)
api.add_router("/vehicles/", vehicles_router)
