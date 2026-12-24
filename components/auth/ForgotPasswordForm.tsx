"use client";

import { useActionState } from "react";
import Link from "next/link";
import { requestPasswordResetAction } from "@/app/actions/auth";
import { FormMessage } from "@/components/FormMessage";
import { SubmitButton } from "@/components/SubmitButton";
import type { ActionState } from "@/lib/validation";

const initialState: ActionState = {};

export function ForgotPasswordForm() {
  const [state, action] = useActionState(requestPasswordResetAction, initialState);
  return (
    <form action={action} className="space-y-4">
      <div>
        <label className="label" htmlFor="reset-email">注册邮箱</label>
        <input id="reset-email" name="email" type="email" className="field" placeholder="you@example.com" autoComplete="email" required />
      </div>
      <FormMessage error={state.error} success={state.success} />
      <SubmitButton className="btn btn-primary btn-lg w-full">发送重置链接</SubmitButton>
      <p className="text-center text-[11.5px] text-faint"><Link href="/login" className="text-accent hover:underline">返回登录</Link></p>
    </form>
  );
}
