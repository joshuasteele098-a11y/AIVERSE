const {sqliteTable:t,text:s,integer:n,primaryKey:pk}=require('drizzle-orm/sqlite-core')
exports.creators=t('creators',{
  uid:s().primaryKey(),handle:s().notNull().unique(),bio:s().notNull(),support:s().notNull(),
  trial:n(),tier:s(),color:s(),tokens:n().notNull().default(100)
})
exports.posts=t('posts',{
  id:s().primaryKey(),uid:s().notNull(),title:s().notNull(),category:s().notNull(),
  description:s().notNull(),data:s().notNull(),media:s().notNull(),stamp:n().notNull()
})
exports.reactions=t('reactions',{uid:s().notNull(),target:s().notNull(),kind:s().notNull(),value:s().notNull()},
  x=>[pk({columns:[x.uid,x.target,x.kind]})])
exports.gifts=t('gifts',{id:s().primaryKey(),sender:s().notNull(),receiver:s().notNull(),post:s().notNull(),amount:n().notNull(),stamp:n().notNull()})
