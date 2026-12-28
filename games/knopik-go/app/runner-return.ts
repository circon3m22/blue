const destinations = {
  menu: { route: 'menu', label: 'В главное меню' },
  street: { route: 'street', label: 'На улицу' },
  story: { route: 'story', label: 'К сюжету' },
} as const;

/** The pause/result button and navigation share the same destination. */
export function runnerReturnDestination(fromMenu: boolean, fromStreet: boolean) {
  return destinations[fromMenu ? 'menu' : fromStreet ? 'street' : 'story'];
}
