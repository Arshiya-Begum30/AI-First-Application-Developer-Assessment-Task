FROM php:8.2-apache

# Copy application files to Apache root
COPY . /var/www/html/

# Expose HTTP port
EXPOSE 80
