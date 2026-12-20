import { forwardRef } from "react";
import {
  Link as RouterLink,
  type LinkProps as RouterLinkProps,
} from "react-router";

type LinkProps = Omit<RouterLinkProps, "to"> & {
  href: RouterLinkProps["to"];
};

export const Link = forwardRef<HTMLAnchorElement, LinkProps>(function Link(
  { href, ...props },
  ref
) {
  return <RouterLink ref={ref} to={href} {...props} />;
});
