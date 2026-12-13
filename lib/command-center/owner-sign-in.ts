import { canUseGoogleProvider } from "../auth";

/** Settings that must exist before anyone can sign in. */
export const signInReady = () => canUseGoogleProvider() && Boolean(process.env.COMMAND_CENTER_EMAIL?.trim());
