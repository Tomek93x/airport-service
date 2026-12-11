from django.contrib import admin

from airport.models import (
    Airport,
    Route,
    Crew,
    AirplaneType,
    Airplane,
    Flight,
    Order,
    Ticket
)


@admin.register(Airport)
class AirportAdmin(admin.ModelAdmin):
    list_display = ("name", "closest_big_city")
    search_fields = ("name", "closest_big_city")


@admin.register(Route)
class RouteAdmin(admin.ModelAdmin):
    list_display = ("source", "destination", "distance")
    list_filter = ("source", "destination")


@admin.register(Crew)
class CrewAdmin(admin.ModelAdmin):
    list_display = ("first_name", "last_name")
    search_fields = ("first_name", "last_name")


@admin.register(AirplaneType)
class AirplaneTypeAdmin(admin.ModelAdmin):
    list_display = ("name",)


@admin.register(Airplane)
class AirplaneAdmin(admin.ModelAdmin):
    list_display = (
        "name",
        "airplane_type",
        "rows",
        "seats_in_row",
        "capacity"
    )
    list_filter = ("airplane_type",)


class FlightListFilter(admin.RelatedFieldListFilter):
    """Flight filter whose labels (route names) come from one query."""

    def field_choices(self, field, request, model_admin):
        flights = Flight.objects.select_related(
            "route__source", "route__destination"
        )
        return [(flight.pk, str(flight)) for flight in flights]


# Querysets for <select> options whose labels (__str__) follow relations.
CHOICE_QUERYSETS = {
    "route": lambda: Route.objects.select_related("source", "destination"),
    "flight": lambda: Flight.objects.select_related(
        "route__source", "route__destination"
    ),
    "order": lambda: Order.objects.select_related("user"),
}


class RelatedChoicesMixin:
    """Build each related <select> with one query per request.

    Without it every option label runs its own queries, and in an inline
    the whole list is fetched again for every row.
    """

    def formfield_for_foreignkey(self, db_field, request, **kwargs):
        if db_field.name in CHOICE_QUERYSETS:
            kwargs["queryset"] = CHOICE_QUERYSETS[db_field.name]()
        field = super().formfield_for_foreignkey(db_field, request, **kwargs)
        if db_field.name in CHOICE_QUERYSETS:
            cache = request.__dict__.setdefault("_admin_choices", {})
            if db_field.name not in cache:
                cache[db_field.name] = list(field.choices)
            field.choices = cache[db_field.name]
        return field


class TicketInline(RelatedChoicesMixin, admin.TabularInline):
    model = Ticket
    extra = 1

    def get_queryset(self, request):
        return super().get_queryset(request).select_related(
            "flight__route__source",
            "flight__route__destination",
            "order__user",
        )


@admin.register(Flight)
class FlightAdmin(RelatedChoicesMixin, admin.ModelAdmin):
    list_display = (
        "route",
        "airplane",
        "departure_time",
        "arrival_time"
    )
    list_filter = ("departure_time", "airplane")
    list_select_related = (
        "route__source", "route__destination", "airplane"
    )
    inlines = [TicketInline]


@admin.register(Order)
class OrderAdmin(admin.ModelAdmin):
    list_display = ("id", "created_at", "user")
    list_filter = ("created_at",)
    inlines = [TicketInline]


@admin.register(Ticket)
class TicketAdmin(RelatedChoicesMixin, admin.ModelAdmin):
    list_display = ("flight", "row", "seat", "order")
    list_filter = (("flight", FlightListFilter),)
    list_select_related = (
        "flight__route__source",
        "flight__route__destination",
        "order__user",
    )
