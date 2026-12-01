"""Thin HTTP API view for Dashboard statistics."""

from drf_spectacular.utils import extend_schema
from rest_framework.permissions import IsAuthenticated
from rest_framework.views import APIView

from apps.core.responses import success_response
from apps.core.schema import ErrorEnvelopeSerializer, envelope_serializer
from apps.dashboard.serializers import DashboardStatsSerializer
from apps.dashboard.services import get_user_dashboard_stats


class DashboardStatsView(APIView):
    """Return user-scoped project and task aggregate statistics."""

    permission_classes = [IsAuthenticated]

    @extend_schema(
        tags=["Dashboard"],
        summary="Retrieve user-scoped dashboard statistics",
        responses={
            200: envelope_serializer("DashboardStatsResponse", DashboardStatsSerializer()),
            401: ErrorEnvelopeSerializer,
        },
    )
    def get(self, request):
        stats = get_user_dashboard_stats(request.user)
        return success_response(
            data=DashboardStatsSerializer(stats).data,
            message="Dashboard statistics retrieved successfully.",
        )
