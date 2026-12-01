"""Thin HTTP API views for Project and ProjectMember endpoints."""

from drf_spectacular.utils import extend_schema
from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.core.responses import success_response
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

    @extend_schema(responses={200: ProjectListSerializer(many=True)})
    def get(self, request):
        projects = list_user_projects(request.user)
        return success_response(
            data=ProjectListSerializer(projects, many=True).data,
            message="Projects retrieved successfully.",
        )

    @extend_schema(request=ProjectWriteSerializer, responses={201: ProjectDetailSerializer})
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

    @extend_schema(responses={200: ProjectDetailSerializer})
    def get(self, request, project_id: int):
        project, task_summary = retrieve_project(user=request.user, project_id=project_id)
        return success_response(
            data=ProjectDetailSerializer(project, context={"task_summary": task_summary}).data,
            message="Project retrieved successfully.",
        )

    @extend_schema(request=ProjectWriteSerializer, responses={200: ProjectDetailSerializer})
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

    @extend_schema(responses={204: None})
    def delete(self, request, project_id: int):
        delete_project(user=request.user, project_id=project_id)
        return Response(status=status.HTTP_204_NO_CONTENT)


class ProjectMemberListCreateView(APIView):
    """List or add members for a specific project."""

    permission_classes = [IsAuthenticated]

    @extend_schema(responses={200: ProjectMemberSerializer(many=True)})
    def get(self, request, project_id: int):
        members = list_project_members(user=request.user, project_id=project_id)
        return success_response(
            data=ProjectMemberSerializer(members, many=True).data,
            message="Project members retrieved successfully.",
        )

    @extend_schema(request=AddMemberSerializer, responses={201: ProjectMemberSerializer})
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

    @extend_schema(responses={204: None})
    def delete(self, request, project_id: int, user_id: int):
        remove_project_member(user=request.user, project_id=project_id, target_user_id=user_id)
        return Response(status=status.HTTP_204_NO_CONTENT)
