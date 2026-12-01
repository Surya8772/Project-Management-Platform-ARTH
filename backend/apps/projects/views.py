"""Thin HTTP API views for Project and ProjectMember endpoints."""

from drf_spectacular.utils import extend_schema
from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.core.responses import success_response
from apps.core.schema import ErrorEnvelopeSerializer, envelope_serializer
from apps.projects.serializers import (
    AddMemberSerializer,
    ProjectDetailSerializer,
    ProjectListSerializer,
    ProjectMemberSerializer,
    ProjectWriteSerializer,
)
from apps.projects.services import (
    add_project_member,
    create_project,
    delete_project,
    list_project_members,
    list_user_projects,
    remove_project_member,
    retrieve_project,
    update_project,
)


class ProjectListCreateView(APIView):
    """List user-visible projects or create a new project."""

    permission_classes = [IsAuthenticated]

    @extend_schema(
        operation_id="projects_list",
        tags=["Projects"],
        summary="List projects where the user is a member",
        responses={
            200: envelope_serializer("ProjectListResponse", ProjectListSerializer(many=True)),
            401: ErrorEnvelopeSerializer,
        },
    )
    def get(self, request):
        projects = list_user_projects(request.user)
        return success_response(
            data=ProjectListSerializer(projects, many=True).data,
            message="Projects retrieved successfully.",
        )

    @extend_schema(
        tags=["Projects"],
        summary="Create a new project (auto-adds owner as member)",
        request=ProjectWriteSerializer,
        responses={
            201: envelope_serializer("ProjectCreateResponse", ProjectDetailSerializer()),
            400: ErrorEnvelopeSerializer,
            401: ErrorEnvelopeSerializer,
        },
    )
    def post(self, request):
        serializer = ProjectWriteSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        project, task_summary = create_project(user=request.user, **serializer.validated_data)
        return success_response(
            data=ProjectDetailSerializer(project, context={"task_summary": task_summary}).data,
            message="Project created successfully.",
            status_code=status.HTTP_201_CREATED,
        )


class ProjectDetailView(APIView):
    """Retrieve, update, or delete a specific project."""

    permission_classes = [IsAuthenticated]

    @extend_schema(
        tags=["Projects"],
        summary="Retrieve project details, members, and task summary",
        responses={
            200: envelope_serializer("ProjectDetailResponse", ProjectDetailSerializer()),
            401: ErrorEnvelopeSerializer,
            404: ErrorEnvelopeSerializer,
        },
    )
    def get(self, request, project_id: int):
        project, task_summary = retrieve_project(user=request.user, project_id=project_id)
        return success_response(
            data=ProjectDetailSerializer(project, context={"task_summary": task_summary}).data,
            message="Project retrieved successfully.",
        )

    @extend_schema(
        tags=["Projects"],
        summary="Update project (owner only)",
        request=ProjectWriteSerializer,
        responses={
            200: envelope_serializer("ProjectUpdateResponse", ProjectDetailSerializer()),
            400: ErrorEnvelopeSerializer,
            401: ErrorEnvelopeSerializer,
            403: ErrorEnvelopeSerializer,
            404: ErrorEnvelopeSerializer,
        },
    )
    def put(self, request, project_id: int):
        serializer = ProjectWriteSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        project, task_summary = update_project(
            user=request.user,
            project_id=project_id,
            **serializer.validated_data,
        )
        return success_response(
            data=ProjectDetailSerializer(project, context={"task_summary": task_summary}).data,
            message="Project updated successfully.",
        )

    @extend_schema(
        tags=["Projects"],
        summary="Delete project and cascade memberships/tasks (owner only)",
        responses={
            204: None,
            401: ErrorEnvelopeSerializer,
            403: ErrorEnvelopeSerializer,
            404: ErrorEnvelopeSerializer,
        },
    )
    def delete(self, request, project_id: int):
        delete_project(user=request.user, project_id=project_id)
        return Response(status=status.HTTP_204_NO_CONTENT)


class ProjectMemberListCreateView(APIView):
    """List or add members for a specific project."""

    permission_classes = [IsAuthenticated]

    @extend_schema(
        tags=["Projects"],
        summary="List project members",
        responses={
            200: envelope_serializer("ProjectMemberListResponse", ProjectMemberSerializer(many=True)),
            401: ErrorEnvelopeSerializer,
            404: ErrorEnvelopeSerializer,
        },
    )
    def get(self, request, project_id: int):
        members = list_project_members(user=request.user, project_id=project_id)
        return success_response(
            data=ProjectMemberSerializer(members, many=True).data,
            message="Project members retrieved successfully.",
        )

    @extend_schema(
        tags=["Projects"],
        summary="Add a member by user_id or email (owner only)",
        request=AddMemberSerializer,
        responses={
            201: envelope_serializer("ProjectMemberCreateResponse", ProjectMemberSerializer()),
            400: ErrorEnvelopeSerializer,
            401: ErrorEnvelopeSerializer,
            403: ErrorEnvelopeSerializer,
            404: ErrorEnvelopeSerializer,
            409: ErrorEnvelopeSerializer,
        },
    )
    def post(self, request, project_id: int):
        serializer = AddMemberSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        membership = add_project_member(
            user=request.user,
            project_id=project_id,
            target_user_id=serializer.validated_data.get("user_id"),
            target_email=serializer.validated_data.get("email"),
        )
        return success_response(
            data=ProjectMemberSerializer(membership).data,
            message="Member added to project successfully.",
            status_code=status.HTTP_201_CREATED,
        )


class ProjectMemberDeleteView(APIView):
    """Remove a member from a project."""

    permission_classes = [IsAuthenticated]

    @extend_schema(
        tags=["Projects"],
        summary="Remove a project member and unassign their tasks (owner only)",
        responses={
            204: None,
            400: ErrorEnvelopeSerializer,
            401: ErrorEnvelopeSerializer,
            403: ErrorEnvelopeSerializer,
            404: ErrorEnvelopeSerializer,
        },
    )
    def delete(self, request, project_id: int, user_id: int):
        remove_project_member(user=request.user, project_id=project_id, target_user_id=user_id)
        return Response(status=status.HTTP_204_NO_CONTENT)
