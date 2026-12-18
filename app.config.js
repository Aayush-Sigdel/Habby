// Only the opt-in local QA harness and Expo Go preview need extra render targets.
// Normal prebuild and the Play app are Android only.
module.exports = ({ config }) => {
  const platforms = ['android'];
  if (process.env.FLOW_LAYOUT_QA === '1') platforms.push('web');
  if (process.env.FLOW_GO_QA === '1') platforms.push('ios');
  return { ...config, platforms };
};
