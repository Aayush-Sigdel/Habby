export const configured = false;
export const cached = async () => ({ owned: [] });
export const prices = async () => ({});
export const listen = () => () => {};
export const cache = async () => {};
export const restore = async () => [];
export const buy = async () => {};
export const verify = async () => {
  throw Error('Android only');
};
