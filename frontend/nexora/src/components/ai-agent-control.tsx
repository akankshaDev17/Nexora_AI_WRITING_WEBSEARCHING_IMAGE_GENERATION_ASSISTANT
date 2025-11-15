import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import type { AgentStatus } from "@/hooks/use-ai-agent-status";
import { AlertCircle, Bot, BotOff, Loader2, RotateCcw } from "lucide-react";
import React from "react";

interface AIAgentControlProps {
  className?: string;
  status: AgentStatus;
  loading: boolean;
  error: string | null;
  toggleAgent: () => Promise<void>;
  checkStatus: () => Promise<void>;
  channelId?: string;
}

const getStatusConfig = (status: AgentStatus, loading: boolean) => {
  if (loading) {
    return {
      variant: "secondary" as const,
      color: "text-orange-600 dark:text-orange-400",
      icon: Loader2,
      text: status === "connected" ? "Disconnecting" : "Connecting",
    };
  }

  switch (status) {
    case "connected":
    case "active":
      return {
        variant: "default" as const,
        color: "text-white",
        bgColor: "bg-green-600",
        icon: Bot,
        text: "Online",
      };
    case "connecting":
      return {
        variant: "secondary" as const,
        color: "text-orange-600 dark:text-orange-400",
        icon: Loader2,
        text: "Connecting",
      };
    case "disconnected":
    default:
      return {
        variant: "outline" as const,
        color: "text-muted-foreground",
        icon: BotOff,
        text: "Offline",
      };
  }
};

export const AIAgentControl: React.FC<AIAgentControlProps> = ({
  className = "",
  status,
  loading,
  error,
  toggleAgent,
  checkStatus,
  channelId,
}) => {
  const statusConfig = getStatusConfig(status, loading);
  const StatusIcon = statusConfig.icon;

  const handleToggle = async () => {
    try {
      await toggleAgent();
      if (status === "connected" || status === "active") {
        toast.info("AI Disconnected: AI assistant has been turned off");
      } else {
        toast.success("AI Connected: AI assistant is now active");
      }
    } catch (err) {
      toast.error(error || "Failed to toggle AI agent");
    }
  };

  const handleRefresh = async () => {
    await checkStatus();
    toast.success("Status Updated: AI agent status has been refreshed");
  };

  return (
    <div className={`flex items-center gap-2 ${className}`}>
      <Badge
        variant={statusConfig.variant}
        className={`${statusConfig.color} px-2 py-1 text-xs font-medium ${
          status === "connected" || status === "active" 
            ? "bg-green-500/20 border-green-500/50" 
            : ""
        }`}
      >
        <StatusIcon
          className={`h-3 w-3 mr-1 ${
            loading || status === "connecting" ? "animate-spin" : ""
          }`}
        />
        {statusConfig.text}
      </Badge>

      {error && (
        <Badge variant="destructive" className="px-2 py-1 text-xs">
          <AlertCircle className="h-3 w-3 mr-1" />
          Error
        </Badge>
      )}

      <div className="flex gap-1">
        {status === "connected" || status === "active" ? (
          // When connected: show disconnect button
          <>
            <Button
              size="sm"
              variant="outline"
              onClick={handleToggle}
              disabled={loading || !channelId}
              className="h-8 px-3 text-xs"
            >
              <BotOff className="h-3 w-3" />
              <span className="ml-1 hidden sm:inline">Disconnect</span>
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={handleRefresh}
              disabled={loading || !channelId}
              className="h-8 w-8 p-0"
              title="Refresh status"
            >
              <RotateCcw className="h-3 w-3" />
            </Button>
          </>
        ) : (
          // When disconnected: show connect button
          <Button
            size="sm"
            variant="default"
            onClick={handleToggle}
            disabled={loading || !channelId}
            className="h-8 px-3 text-xs"
          >
            <Bot className="h-3 w-3" />
            <span className="ml-1 hidden sm:inline">Connect</span>
          </Button>
        )}
      </div>
    </div>
  );
};