// Settings shared by every post in this folder. No need to edit.
export default {
  layout: "post.njk",
  section: "guides",
  nav: "guides",
  eleventyComputed: {
    permalink: data => data.draft ? false : `guides/${data.page.fileSlug}.html`,
  },
};
