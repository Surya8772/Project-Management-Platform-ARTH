"""Serializers for Project and ProjectMember endpoints."""

from rest_framework import serializers

from apps.projects.models import Project, ProjectMember


class ProjectOwnerSerializer(serializers.Serializer):
    """Minimal public-safe owner representation."""

    id = serializers.IntegerField(read_only=True)
    name = serializers.CharField(read_only=True)
    email = serializers.EmailField(read_only=True)


class ProjectMemberSerializer(serializers.ModelSerializer):
    """Representation of a project member without any role fields (PBAC only)."""

    user_id = serializers.IntegerField(source="user.id", read_only=True)
    name = serializers.CharField(source="user.name", read_only=True)
    email = serializers.EmailField(source="user.email", read_only=True)
    is_owner = serializers.SerializerMethodField()

    class Meta:
        model = ProjectMember
        fields = ("id", "user_id", "name", "email", "is_owner", "joined_at")
        read_only_fields = fields

    def get_is_owner(self, obj: ProjectMember) -> bool:
        return obj.user_id == obj.project.owner_id


class TaskSummarySerializer(serializers.Serializer):
    """Aggregated task counts for a project."""

    total = serializers.IntegerField(read_only=True)
    todo = serializers.IntegerField(read_only=True)
    in_progress = serializers.IntegerField(read_only=True)
    completed = serializers.IntegerField(read_only=True)


class ProjectListSerializer(serializers.ModelSerializer):
    """Project summary for list views."""

    owner = ProjectOwnerSerializer(read_only=True)
    member_count = serializers.IntegerField(read_only=True)
    task_count = serializers.IntegerField(read_only=True)

    class Meta:
        model = Project
        fields = (
            "id",
            "name",
            "description",
            "owner",
            "member_count",
            "task_count",
            "created_at",
            "updated_at",
        )
        read_only_fields = fields


class ProjectDetailSerializer(serializers.ModelSerializer):
    """Detailed project view including members and task summary."""

    owner = ProjectOwnerSerializer(read_only=True)
    member_count = serializers.SerializerMethodField()
    task_count = serializers.SerializerMethodField()
    members = ProjectMemberSerializer(source="memberships", many=True, read_only=True)
    task_summary = serializers.SerializerMethodField()

    class Meta:
        model = Project
        fields = (
            "id",
            "name",
            "description",
            "owner",
            "member_count",
            "task_count",
            "members",
            "task_summary",
            "created_at",
            "updated_at",
        )
        read_only_fields = fields

    def get_member_count(self, obj: Project) -> int:
        if hasattr(obj, "member_count"):
            return obj.member_count
        return obj.memberships.count()

    def get_task_count(self, obj: Project) -> int:
        summary = self.context.get("task_summary")
        if summary is not None:
            return summary["total"]
        if hasattr(obj, "task_count"):
            return obj.task_count
        return obj.tasks.count()

    def get_task_summary(self, obj: Project) -> dict[str, int]:
        summary = self.context.get("task_summary")
        if summary is not None:
            return summary
        return {"total": 0, "todo": 0, "in_progress": 0, "completed": 0}


class ProjectWriteSerializer(serializers.Serializer):
    """Validates project creation and update payloads."""

    name = serializers.CharField(max_length=200, required=True, allow_blank=False)
    description = serializers.CharField(required=False, allow_blank=True, default="")

    def validate_name(self, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise serializers.ValidationError("Project name cannot be blank.")
        return cleaned

    def validate_description(self, value: str) -> str:
        return value.strip()


class AddMemberSerializer(serializers.Serializer):
    """Validates add-member request accepting either user_id or email."""

    user_id = serializers.IntegerField(required=False, min_value=1)
    email = serializers.EmailField(required=False)

    def validate_email(self, value: str) -> str:
        return value.strip().lower()

    def validate(self, attrs):
        if "user_id" not in attrs and "email" not in attrs:
            raise serializers.ValidationError("Provide either 'user_id' or 'email' to add a member.")
        return attrs
