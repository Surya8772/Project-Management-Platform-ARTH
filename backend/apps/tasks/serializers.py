"""Serializers for Task creation, update, and representation."""

from rest_framework import serializers

from apps.tasks.models import Task, TaskPriority, TaskStatus


class TaskUserSummarySerializer(serializers.Serializer):
    """Minimal public-safe user reference on a task."""

    id = serializers.IntegerField(read_only=True)
    name = serializers.CharField(read_only=True)
    email = serializers.EmailField(read_only=True)


class TaskSerializer(serializers.ModelSerializer):
    """Full Task representation with project and user summaries."""

    project_id = serializers.IntegerField(read_only=True)
    project_name = serializers.CharField(source="project.name", read_only=True)
    project_owner_id = serializers.IntegerField(source="project.owner_id", read_only=True)
    created_by = TaskUserSummarySerializer(read_only=True)
    assignee = TaskUserSummarySerializer(read_only=True, allow_null=True)

    class Meta:
        model = Task
        fields = (
            "id",
            "project_id",
            "project_name",
            "project_owner_id",
            "title",
            "description",
            "priority",
            "status",
            "due_date",
            "created_by",
            "assignee",
            "created_at",
            "updated_at",
        )
        read_only_fields = fields


class TaskCreateSerializer(serializers.Serializer):
    """Validates input for creating a task within a project."""

    title = serializers.CharField(max_length=255, required=True, allow_blank=False)
    description = serializers.CharField(required=False, allow_blank=True, default="")
    priority = serializers.ChoiceField(
        choices=TaskPriority.choices,
        required=False,
        default=TaskPriority.MEDIUM,
    )
    assignee_id = serializers.IntegerField(required=False, allow_null=True, default=None, min_value=1)
    due_date = serializers.DateField(required=False, allow_null=True, default=None)

    def validate_title(self, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise serializers.ValidationError("Task title cannot be blank.")
        return cleaned

    def validate_description(self, value: str) -> str:
        return value.strip()


class TaskUpdateSerializer(serializers.Serializer):
    """Validates PUT/PATCH payloads for updating a task."""

    title = serializers.CharField(max_length=255, required=False, allow_blank=True)
    description = serializers.CharField(required=False, allow_blank=True)
    priority = serializers.ChoiceField(choices=TaskPriority.choices, required=False)
    status = serializers.ChoiceField(choices=TaskStatus.choices, required=False)
    assignee_id = serializers.IntegerField(required=False, allow_null=True, min_value=1)
    due_date = serializers.DateField(required=False, allow_null=True)

    def validate_title(self, value: str) -> str:
        return value.strip()

    def validate_description(self, value: str) -> str:
        return value.strip()
