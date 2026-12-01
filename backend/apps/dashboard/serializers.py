"""Serializers for user-scoped Dashboard statistics."""

from rest_framework import serializers


class DashboardStatsSerializer(serializers.Serializer):
    """Aggregated project and task metrics scoped to the authenticated user."""

    total_projects = serializers.IntegerField(read_only=True)
    active_projects = serializers.IntegerField(read_only=True)
    total_tasks = serializers.IntegerField(read_only=True)
    completed_tasks = serializers.IntegerField(read_only=True)
    pending_tasks = serializers.IntegerField(read_only=True)
