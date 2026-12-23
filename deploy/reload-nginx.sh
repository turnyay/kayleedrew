#!/bin/sh
set -eu
/usr/sbin/nginx -t
if systemctl is-active --quiet nginx; then
  systemctl reload nginx
else
  systemctl start nginx
fi
