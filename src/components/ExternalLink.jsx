/** Link to another site. Its text comes from the caller, or from <Trans>. */
export default function ExternalLink({ href, children }) {
  return <a href={href} target="_blank" rel="noopener noreferrer">{children}</a>
}
