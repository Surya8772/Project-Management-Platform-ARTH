"""Thin HTTP API views for Task management and global task search."""

from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.core.responses import success_response
from apps.tasks.models import TaskPriority, TaskStatus
from apps.tasks.serializers import (
    TaskCreateSerializer,
    TaskSerializer,
    TaskUpdateSerializer,
)
from apps.tasks.services import (
    create_task,
    delete_task,
    list_project_tasks,
    retrieve_task,
    search_user_tasks,
    update_task,
)


class ProjectTaskListCreateView(APIView):
    """List tasks for a project or create a new task within that project."""

    permission_classes = [IsAuthenticated]

    @extend_schema(responses={200: TaskSerializer(many=True)})
    def get(self, request, project_id: int):
        tasks = list_project_tasks(user=request.user, project_id=project_id)
        return success_response(
            data=TaskSerializer(tasks, many=True).data,
            message="Project tasks retrieved successfully.",
        )

    @extend_schema(request=TaskCreateSerializer, responses={201: TaskSerializer})
    def post(self, request, project_id: int):
        serializer = TaskCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        task = create_task(
            user=request.user,
            project_id=project_id,
            **serializer.validated_data,
        )
        return success_response(
            data=TaskSerializer(task).data,
            message="Task created successfully.",
            status_code=status.HTTP_201_CREATED,
        )


class TaskDetailView(APIView):
    """Retrieve, update (PUT/PATCH), or delete a specific task."""

    permission_classes = [IsAuthenticated]

    @extend_schema(responses={200: TaskSerializer})
    def get(self, request, task_id: int):
        task = retrieve_task(user=request.user, task_id=task_id)
        return success_response(
            data=TaskSerializer(task).data,
            message="Task retrieved successfully.",
        )

    @extend_schema(request=TaskUpdateSerializer, responses={200: TaskSerializer})
    def put(self, request, task_id: int):
        serializer = TaskUpdateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        task = update_task(
            user=request.user,
            task_id=task_id,
            data=serializer.validated_data,
            partial=False,
        )
        return success_response(
            data=TaskSerializer(task).data,
            message="Task updated successfully.",
        )

    @extend_schema(request=TaskUpdateSerializer, responses={200: TaskSerializer})
    def patch(self, request, task_id: int):
        serializer = TaskUpdateSerializer(data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        task = update_task(
            user=request.user,
            task_id=task_id,
            data=serializer.validated_data,
            partial=True,
        )
        return success_response(
            data=TaskSerializer(task).data,
            message="Task updated successfully.",
        )

    @extend_schema(responses={204: None})
    def delete(self, request, task_id: int):
        delete_task(user=request.user, task_id=task_id)
        return Response(status=status.HTTP_204_NO_CONTENT)


class GlobalTaskSearchView(APIView):
    """Search and filter tasks across the user's visible projects with pagination."""

    permission_classes = [IsAuthenticated]

    @extend_schema(
        parameters=[
            OpenApiParameter("search", OpenApiTypes.STR, description="Search title or description"),
            OpenApiParameter("status", OpenApiTypes.STR, enum=TaskStatus.values),
            OpenApiParameter("priority", OpenApiTypes.STR, enum=TaskPriority.values),
            OpenApiParameter("project_id", OpenApiTypes.INT),
            OpenApiParameter("page", OpenApiTypes.INT),
            OpenApiParameter("limit", OpenApiTypes.INT),
        ],
        responses={200: TaskSerializer(many=True)},
    )
    def get(self, request):
        result = search_user_tasks(user=request.user, query_params=request.query_params)
        return success_response(
            data={
                "tasks": TaskSerializer(result["items"], many=True).data,
                "current_page": result["current_page"],
                "page_size": result["page_size"],
                "total_records": result["total_records"],
                "total_pages": result["total_pages"],
            },
            message="Tasks retrieved successfully.",
        )
