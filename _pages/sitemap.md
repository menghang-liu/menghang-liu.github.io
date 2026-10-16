---
layout: single
title: "Sitemap"
permalink: /sitemap/
author_profile: true
---

<p>Explore the main sections of this website.</p>

<ul>
  <li><a href="{{ site.baseurl }}/">Homepage</a></li>
  {% for item in site.data.navigation.main %}
  <li><a href="{{ site.baseurl }}{{ item.url }}">{{ item.title }}</a></li>
  {% endfor %}
</ul>
