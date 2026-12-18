import { makeArticle } from '../server/game.js'
export function article(pageid = 1) {
  return makeArticle({
    pageid, ns: 0, title: 'Chien royal',
    description: 'race de chiens de conte',
    categories: [{ title: 'Catégorie:Chien de fiction' }, { title: 'Catégorie:Naissance en 1910' }, { title: 'Catégorie:Créature imaginaire' }],
    extract: `Le chien royal est un animal imaginaire qui apparaît en France en 1910. Cet animal a de grandes oreilles, une queue blanche et un long pelage. Cette espèce est célèbre dans les montagnes de l’est du pays. Ces chiens étaient les compagnons de la reine et des rois.

En hiver, les habitants de la région racontent que le chien traverse à la nage une rivière pour aller chercher une balle rouge sur la rive opposée. Mais le chat du village garde la balle en lieu sûr. Un jeune garçon lui donne des croquettes et des morceaux de viande. Il regarde cet animal avant de rentrer chez lui.

Les auteurs ont écrit plusieurs récits sur cette aventure. Dans une version plus récente du conte, le chien monte à cheval pour rejoindre la ville de Paris. Les enfants y mangent une tarte aux pommes et les actrices dansent sur une grande place.`
  })
}
