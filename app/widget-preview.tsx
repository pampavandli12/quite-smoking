// Development only. app/_layout.tsx blocks this route in release builds, and because
// __DEV__ is a build-time constant the screen's code is left out of their bundle too.
const WidgetPreviewRoute = __DEV__
  ? // eslint-disable-next-line @typescript-eslint/no-require-imports
    (require('@/widgets/WidgetPreviewScreen') as typeof import('@/widgets/WidgetPreviewScreen'))
      .default
  : () => null;

export default WidgetPreviewRoute;
