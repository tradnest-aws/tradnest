'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { FieldError, FieldValues, FormProvider, useForm, useFormContext } from 'react-hook-form';

import { Button } from '@/components/atoms';
import { Alert } from '@/components/atoms/Alert/Alert';
import { LabeledInput } from '@/components/cells';
import { useSession } from '@/components/providers';
import { restoreActiveOrder } from '@/lib/data/cart';
import { login, transferCart } from '@/lib/data/customer';
import { toast } from '@/lib/helpers/toast';
import { getMarketCopy } from '@/lib/i18n/market-copy';
import Spinner from '@/icons/spinner';

import { LoginFormData, loginFormSchema } from './schema';
import { resolveLoginSubmit } from './login-submit';
import { useCopy } from '@/lib/i18n/useCopy';

export const LoginForm = () => {
  const methods = useForm<LoginFormData>({
    resolver: zodResolver(loginFormSchema),
    defaultValues: {
      email: '',
      password: ''
    }
  });

  return (
    <FormProvider {...methods}>
      <Form />
    </FormProvider>
  );
};

const Form = () => {
  const t = useCopy();
  const { language } = useSession();
  const market = getMarketCopy(language);
  const {
    handleSubmit,
    register,
    formState: { errors, isSubmitting }
  } = useFormContext();
  const router = useRouter();
  const searchParams = useSearchParams();
  const isSessionExpired = searchParams.get('sessionExpired') === 'true';
  const isSessionRequired = searchParams.get('sessionRequired') === 'true';

  const submit = async (data: FieldValues) => {
    const formData = new FormData();
    formData.append('email', data.email);
    formData.append('password', data.password);

    const res = await login(formData);
    const outcome = resolveLoginSubmit(res, t.genericError);

    if (outcome.type === 'continue') {
      try {
        await transferCart();
        await restoreActiveOrder();
      } catch {
        // Session is already stored. Cart merge should not block entry.
      }
      router.push(outcome.href);
      return;
    }

    toast.error({ title: outcome.message });
  };

  const getAuthMessage = () => {
    if (isSessionExpired) {
      return t.sessionExpired;
    }
    if (isSessionRequired) {
      return t.sessionRequired;
    }
    return null;
  };

  const authMessage = getAuthMessage();

  return (
    <main
      className="container"
      data-testid="login-page"
    >
      <div className="mx-auto mt-[calc(2rem+8px)] w-full max-w-xl space-y-4">
        {authMessage && (
          <Alert
            title={authMessage}
            className="w-full"
            icon
            data-testid="login-auth-alert"
          />
        )}
        <div
          className="rounded-sm border p-4"
          data-testid="login-form-container"
        >
          <h1 className="heading-md mb-8 uppercase text-primary">{t.loginTitle}</h1>
          <form
            onSubmit={handleSubmit(submit)}
            data-testid="login-form"
          >
            <div className="space-y-4">
              <LabeledInput
                label={t.emailLabel}
                placeholder={t.emailPlaceholder}
                error={errors.email as FieldError}
                data-testid="login-email-input"
                {...register('email')}
              />
              <LabeledInput
                label={t.passwordLabel}
                placeholder={t.passwordPlaceholder}
                type="password"
                error={errors.password as FieldError}
                data-testid="login-password-input"
                {...register('password')}
              />
            </div>

            <Link
              href="/forgot-password"
              className="label-md mt-4 block text-end uppercase text-action-on-secondary"
              data-testid="login-forgot-password-link"
            >
              {t.forgotPassword}
            </Link>

            <Button
              className="mt-8 inline-flex w-full items-center justify-center uppercase !bg-[#ff6b4a] !text-[#17211f] hover:!bg-[#ff8065] active:!bg-[#ff6b4a] disabled:!bg-[#ff6b4a] disabled:!text-[#17211f]"
              disabled={isSubmitting}
              data-testid="login-submit-button"
            >
              {isSubmitting ? (
                <span className="inline-flex items-center justify-center gap-2">
                  <Spinner color="#17211f" />
                  {market.attemptingLogin}
                </span>
              ) : (
                t.login
              )}
            </Button>
          </form>
        </div>

        <div className="rounded-sm border p-4">
          <h2 className="heading-md mb-4 uppercase text-primary">
            {t.needBuyer}
          </h2>
          <Link
            href="/register"
            data-testid="login-register-link"
          >
            <Button
              variant="tonal"
              className="mt-8 flex w-full justify-center uppercase !bg-black !text-white hover:!bg-neutral-800 active:!bg-black"
            >
              {t.createBuyerAccount}
            </Button>
          </Link>
        </div>
      </div>
    </main>
  );
};
