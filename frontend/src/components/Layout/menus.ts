import {
  BarChart3,
  Bot,
  CalendarClock,
  ClipboardList,
  CreditCard,
  FileSearch,
  FileText,
  FlaskConical,
  // GraduationCap,
  LayoutDashboard,
  MessageSquare,
  MessagesSquare,
  ScrollText,
  Settings,
  TerminalSquare,
   ThumbsDown,
  TrendingUp,
  UserCog,
  UserRound,
  Users,
  UsersRound,
  type LucideIcon,
} from "lucide-react";
import type { UserRole } from "../../types";

export interface MenuItem {
  to: string;
  label: string;
  icon: LucideIcon;
  end?: boolean;
  badge?: string;
}
export interface MenuGroup {
  title?: string;
  items: MenuItem[];
}

export const roleHome: Record<UserRole, string> = {
  student: "/student",
  advisor: "/advisor",
  admin: "/admin",
};

export const roleLabel: Record<UserRole, string> = {
  student: "Sinh Viên",
  advisor: "Cố Vấn",
  admin: "Quản Trị Viên",
};

export const sidebarTitle: Record<UserRole, string> = {
  student: "Sinh Viên",
  advisor: "Cố Vấn",
  admin: "Quản Trị",
};

export const menus: Record<UserRole, MenuGroup[]> = {
  student: [
    {
      title: "Cá nhân",
      items: [
        {
          to: "/student",
          label: "Tổng quan",
          icon: LayoutDashboard,
          end: true,
        },
        { to: "/student/profile", label: "Hồ sơ cá nhân", icon: UserRound },
        // { to: "/student/grades", label: "Điểm số", icon: GraduationCap },
        { to: "/student/progress", label: "Tiến độ học tập", icon: TrendingUp },
        { to: "/student/exams", label: "Lịch thi", icon: CalendarClock },
      ],
    },
    {
      title: "Học vụ",
      items: [
        { to: "/student/tuition", label: "Học phí", icon: CreditCard },
        {
          to: "/student/register",
          label: "Đăng ký tín chỉ",
          icon: ClipboardList,
        },
      ],
    },
    {
      title: "Hỗ trợ",
      items: [
        { to: "/student/chat", label: "Trợ lý học vụ", icon: Bot, badge: "AI" },
        { to: "/student/advisor", label: "Nhắn cố vấn", icon: MessagesSquare },
      ],
    },
  ],
  advisor: [
    {
      title: "Công việc",
      items: [
        {
          to: "/advisor",
          label: "Giải đáp sinh viên",
          icon: MessagesSquare,
          end: true,
        },
        {
          to: "/advisor/students",
          label: "Sinh viên phụ trách",
          icon: UsersRound,
        },
        { to: "/advisor/reports", label: "Báo cáo", icon: BarChart3 },
      ],
    },
  ],
  admin: [
    {
      title: "Tổng quan",
      items: [
        { to: "/admin", label: "Dashboard", icon: LayoutDashboard, end: true },
      ],
    },
    {
      title: "Chatbot & Đánh giá",
      items: [
        {
          to: "/admin/test-bot",
          label: "Thử Chatbot",
          icon: MessageSquare,
        },
        { to: "/admin/test-rag", label: "Kiểm thử RAG", icon: FileSearch },
        { to: "/admin/test-sql", label: "Kiểm thử SQL", icon: TerminalSquare },
        { to: "/admin/feedbacks", label: "Feedback", icon: ThumbsDown },
        {
          to: "/admin/evaluate",
          label: "Đánh giá Chatbot",
          icon: FlaskConical,
        },
      ],
    },
    {
      title: "Tri thức & Dữ liệu",
      items: [
        { to: "/admin/docs", label: "Tài liệu RAG", icon: FileText },
        { to: "/admin/students", label: "Sinh viên", icon: Users },
        { to: "/admin/users", label: "Người dùng", icon: UserCog },
      ],
    },
    {
      title: "Hệ thống",
      items: [
        { to: "/admin/settings", label: "Cấu hình Bot", icon: Settings },
        { to: "/admin/logs", label: "Nhật ký", icon: ScrollText },
      ],
    },
  ],
};

export function findMenuLabel(pathname: string): string | undefined {
  for (const role of Object.keys(menus) as UserRole[]) {
    for (const g of menus[role]) {
      const hit = g.items.find((i) => i.to === pathname);
      if (hit) return hit.label;
    }
  }
  return undefined;
}
