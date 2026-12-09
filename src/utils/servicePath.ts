const basePath = () => import.meta.env.BASE_URL || '/';

export const servicePath = (serviceId: string) => `${basePath()}${serviceId}`;

export const exampleHref = (serviceId: string, exampleKey: string) =>
  `${servicePath(serviceId)}?example=${encodeURIComponent(exampleKey)}`;

/** Loads another page, so the editors start from what its URL says. */
export const navigate = (url: string) => {
  window.location.href = url;
};
