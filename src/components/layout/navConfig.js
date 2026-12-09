import {
  LayoutDashboard, Calendar, Building2, CreditCard, ScrollText, Users, GraduationCap,
  BookOpen, FolderTree, ClipboardList, Wallet, BarChart3, Settings,
  FileCheck2, Compass, Library, Award, Receipt, Shield, Clock, Video, MessageSquare
} from 'lucide-react';

export const NAV = {
  SUPER_ADMIN: [
    { to: '/super-admin/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/super-admin/organizations', label: 'Organizations', icon: Building2, requiredPermissions: ['TRACK_ORGANIZATIONS'] },
    { to: '/super-admin/organizations?filter=pending', label: 'Pending Approvals', icon: ClipboardList, requiredPermissions: ['TRACK_ORGANIZATIONS'] },
    { to: '/super-admin/organizations?filter=rejected', label: 'Rejected Applications', icon: FileCheck2, requiredPermissions: ['TRACK_ORGANIZATIONS'] },
    { to: '/super-admin/organizations?filter=expiring', label: 'Expired/Expiring', icon: ScrollText, requiredPermissions: ['TRACK_ORGANIZATIONS'] },
    { to: '/super-admin/regions', label: 'Global Regions', icon: Compass, requiredPermissions: ['TRACK_ORGANIZATIONS'] },
    { to: '/super-admin/subscription-plans', label: 'Subscription Plans', icon: CreditCard, requiredPermissions: ['TRACK_ORGANIZATIONS'] },
    { to: '/super-admin/audit-logs', label: 'Audit Logs', icon: ScrollText },
    { to: '/super-admin/payments', label: 'Payments', icon: Wallet, requiredPermissions: ['TRACK_FINANCE'] },
    { to: '/super-admin/users', label: 'All Users', icon: Users, requiredPermissions: ['TRACK_USERS'] },
    { to: '/super-admin/students', label: 'Students', icon: GraduationCap, requiredPermissions: ['TRACK_STUDENTS'] },
    { to: '/super-admin/team', label: 'Team', icon: Shield, requiredPermissions: ['MANAGE_ROLES'] },
  ],
  ORG_USER: [
    { to: '/admin/dashboard', label: 'Dashboard', icon: LayoutDashboard, requiredPermissions: ['MANAGE_CONTENT', 'MANAGE_USERS', 'ALL'] },
    
    // Curriculum & Academics
    { to: '/admin/programs', label: 'Programs & Degrees', icon: GraduationCap },
    { to: '/admin/semesters', label: 'Semesters', icon: Clock },
    { to: '/admin/courses', label: 'Course Catalog', icon: BookOpen },
    { to: '/admin/live-sessions', label: 'Live Sessions (Zoom)', icon: Video },
    { to: '/admin/unanswered-questions', label: 'Unanswered Questions', icon: MessageSquare },
    { to: '/admin/batches', label: 'Cohorts / Batches', icon: FolderTree },
    { to: '/admin/certificate-templates', label: 'Certificate Templates', icon: Award },
    
    // Users & Roles
    { to: '/admin/students', label: 'Students', icon: GraduationCap, requiredPermissions: ['MANAGE_USERS', 'ALL'] },
    { to: '/admin/faculty', label: 'Faculty', icon: Users, requiredPermissions: ['MANAGE_USERS', 'ALL'] },
    { to: '/admin/team', label: 'Admins & Team', icon: Shield },
    
    // Enrollment & Examination Records
    { to: '/admin/enrollments', label: 'Enrollments', icon: ClipboardList },
    { to: '/admin/grades', label: 'Grades & Transcripts', icon: ScrollText },
    { to: '/admin/exam-reviews', label: 'Review Exams', icon: FileCheck2 },
    { to: '/admin/approvals', label: 'Content Approvals', icon: FileCheck2, requiredPermissions: ['MANAGE_CONTENT', 'ALL'] },
    { to: '/admin/program-expiry', label: 'Program Expiry', icon: Clock },
    { to: '/admin/dmin-evaluations', label: 'D.Min Evaluations', icon: Award },
    
    // Finance & Global Setup
    { to: '/admin/payments', label: 'Payments', icon: Wallet },
    { to: '/admin/regions', label: 'Regions & Pricing', icon: Compass },
  ],
  FACULTY: [
    { to: '/faculty/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/faculty/courses', label: 'My Courses', icon: BookOpen },
    { to: '/faculty/live-sessions', label: 'Live Sessions (Zoom)', icon: Video },
    { to: '/faculty/unanswered-questions', label: 'Unanswered Questions', icon: MessageSquare },
    { to: '/faculty/grading-queue', label: 'Grading Queue', icon: ClipboardList },
    { to: '/faculty/exam-reviews', label: 'Review Exams', icon: FileCheck2 },
    { to: '/faculty/program-expiry', label: 'Program Expiry', icon: Clock },
  ],
  STUDENT: [
    { to: '/student/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/student/programs', label: 'My Program', icon: GraduationCap },
    { to: '/student/my-courses', label: 'My Courses', icon: Library },
    { to: '/student/live-sessions', label: 'Live Sessions (Zoom)', icon: Video },
    { to: '/student/journey', label: 'My Journey', icon: Clock },
    { to: '/student/results', label: 'Results', icon: FileCheck2 },
    { to: '/student/certificates', label: 'Certificates', icon: Award },
    { to: '/student/payments', label: 'Payments', icon: Receipt },
  ],
  FINANCE: [
    { to: '/finance/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/finance/payments', label: 'Payments', icon: Wallet },
  ],
};

export const ROLE_LABEL = {
  SUPER_ADMIN: 'Super Admin',
  ORG_USER: 'Org Admin',
  FACULTY: 'Faculty',
  STUDENT: 'Student',
  FINANCE: 'Finance',
};
