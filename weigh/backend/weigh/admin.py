from django.contrib import admin
from import_export.admin import ExportMixin, ImportExportMixin
from import_export.resources import ModelResource

from weigh.models.facility import Device, Facility
from weigh.models.operations import Log, Option, RegisteredVehicle
from weigh.models.sync import Deletion
from weigh.models.users import User


@admin.register(User)
class UserModelAdmin(admin.ModelAdmin):
    list_display = ("username", "is_active")


@admin.register(Facility)
class FacilityModelAdmin(admin.ModelAdmin):
    list_display = ("name", "created")


@admin.register(Device)
class DeviceModelAdmin(admin.ModelAdmin):
    list_display = ("pk", "facility__name", "name", "last_active")
    list_filter = ("facility",)


class RegisteredVehicleResource(ModelResource):
    class Meta:
        model = RegisteredVehicle
        exclude = ("created", "modified")


@admin.register(RegisteredVehicle)
class RegisteredVehicleModelAdmin(ImportExportMixin, admin.ModelAdmin):
    list_display = ("pk", "vehicle_number", "base_weight")
    resource_classes = [RegisteredVehicleResource]


@admin.register(Option)
class OptionModelAdmin(admin.ModelAdmin):
    list_display = ("pk", "name", "type", "facility")
    list_filter = ("type", "facility")


class LogStatusFilter(admin.SimpleListFilter):
    """
    A filter for the logs table that filters for pending and complete
    transaction logs.
    """

    title = "Status"
    parameter_name = "status"

    def lookups(self, request, model_admin):
        return [
            ("in_progress", "In Progress"),
            ("complete", "Complete"),
        ]

    def queryset(self, request, queryset):
        q = queryset

        match self.value():
            case "in_progress":
                q = q.exclude(weight_1__gt=0)

            case "complete":
                q = q.filter(weight_1__gt=0)

        return q


class LogModelResource(ModelResource):
    class Meta:
        model = Log
        exclude = ("created", "modified")


@admin.register(Log)
class LogModelAdmin(ExportMixin, admin.ModelAdmin):
    list_display = (
        "pk",
        "device__facility",
        "vehicle_number",
        "weight_0",
        "weight_1",
        "created",
        "modified",
    )
    list_filter = ("device__facility", LogStatusFilter)
    search_fields = ("vehicle_number",)
    ordering = ("-created",)
    resource_classes = [LogModelResource]


@admin.register(Deletion)
class DeletionModelAdmin(admin.ModelAdmin):
    list_display = ("pk", "key", "table", "created")
    list_filter = ("table",)
