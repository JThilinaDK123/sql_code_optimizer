"use client";

import { useParams } from "next/navigation";
import Workspace from "@/components/Workspace";

export default function ProjectWorkspacePage() {
  const { id } = useParams<{ id: string }>();
  return <Workspace projectId={id} />;
}
