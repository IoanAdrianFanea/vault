/*
Text-only action button in accent, muted or danger tones, and the group that
shows a row's actions side by side with a "/" between them.
*/


import { Children, Fragment, type ButtonHTMLAttributes, type ReactNode } from 'react';
import {
  textActionClassName,
  type TextActionTone,
  type TextActionVariant,
} from './textActionStyles';

export interface TextActionProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  tone?: TextActionTone;
  variant?: TextActionVariant;
}

export function TextAction({
  tone = 'accent',
  variant = 'label',
  type = 'button',
  className,
  ...rest
}: TextActionProps) {
  return (
    <button
      type={type}
      className={textActionClassName(tone, variant, className)}
      {...rest}
    />
  );
}

/** A row's text actions side by side, with a "/" between each one shown. */
export function TextActionGroup({ children }: { children: ReactNode }) {
  return (
    <div className="inline-flex items-center gap-1.5">
      {Children.toArray(children).map((child, index) => (
        <Fragment key={index}>
          {index > 0 && (
            <span className="text-small text-line-strong" aria-hidden="true">
              /
            </span>
          )}
          {child}
        </Fragment>
      ))}
    </div>
  );
}
