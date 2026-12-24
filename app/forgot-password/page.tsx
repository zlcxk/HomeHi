import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell } from "@/components/auth/AuthShell";
import { ForgotPasswordForm } from "@/components/auth/ForgotPasswordForm";

export const metadata: Metadata = { title: "找回密码", robots: { index: false, follow: false } };

export default function ForgotPasswordPage() {
  return (
    <AuthShell eyebrow="账号恢复" title={<>通过邮箱找回<br />你的家庭空间。</>} subtitle="输入注册邮箱。如果账号存在且邮件服务正常，我们会发送一次性重置链接。">
      <ForgotPasswordForm />
    </AuthShell>
  );
}
