export type FormActionState = {
  error: string | null;
  notice: string | null;
  savedName?: string | null;
  resetKey?: number;
};

export const initialFormActionState: FormActionState = { error: null, notice: null };
