import { getCollection } from 'astro:content';

export async function articlePaths() {
  const articles = await getCollection('posts', ({data}) => !data.draft);
  const studioPosts = await getCollection('photoPosts');
  const posts = [...articles, ...studioPosts];
  if (new Set(posts.map(post => post.id)).size !== posts.length) throw new Error('Duplicate Photolog URL');
  return posts.map(post => ({ params: { slug: post.id }, props: { post } }));
}
