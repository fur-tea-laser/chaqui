interface ClientIndexProps {
  bundleUrl: string
  cssUrl: string
}

export function ClientIndex({
  bundleUrl,
  cssUrl,
}: ClientIndexProps) {
  return (
    <html lang="en">
      <head>
        <meta charSet="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <title>Caqui</title>
        <link rel="stylesheet" href={cssUrl} />
      </head>
      <body>
        <div id="app"></div>
        <script type="module" src={bundleUrl}></script>
      </body>
    </html>
  )
}