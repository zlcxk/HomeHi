"use client";

import { useActionState } from "react";
import Link from "next/link";
import { resetPasswordAction } from "@/app/actions/auth";
import { FormMessage } from "@/components/FormMessage";
import { SubmitButton } from "@/components/SubmitButton";
import type { ActionState } from "@/lib/validation";

const initialState: ActionState = {};

export function ResetPasswordForm({ token }: { token: string }) {
  const [state, action] = useActionState(resetPasswordAction, initialState);
  if (!token) {
    return <div className="space-y-4"><p className="text-sm text-muted">重置链接缺少令牌，请重新申请。</p><Link href="/forgot-password" className="btn btn-primary btn-lg w-full">重新申请</Link></div>;
  }
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="token" value={token} />
      <div>
        <label className="label" htmlFor="new-password">新密码</label>
        <input id="new-password" name="newPassword" type="password" className="field" autoComplete="new-password" minLength={8} required />
      </div>
      <div>
        <label className="label" htmlFor="confirm-password">确认新密码</label>
        <input id="confirm-password" name="confirmPassword" type="password" className="field" autoComplete="new-password" minLength={8} required />
      </div>
      <FormMessage error={state.error} success={state.success} />
      <SubmitButton className="btn btn-primary btn-lg w-full">重置密码</SubmitButton>
    </form>
  );
}
