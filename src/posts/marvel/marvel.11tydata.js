// Settings shared by every Marvel post. No need to edit.
export default {
  layout: "post.njk",
  section: "marvel",
  nav: "marvel",
  eleventyComputed: {
    permalink: data => data.draft ? false : `marvel/${data.page.fileSlug}.html`,
  },
};
