const Notification = require('../models/Notification');
const { emitToUser } = require('../socket');

async function createNotification({ user, type, title, message, link = '/notifications', relatedAuction = null }) {
  if (!user) return null;
  const notification = await Notification.create({
    user,
    type,
    title,
    message,
    link,
    relatedAuction,
  });

  emitToUser(user, 'notification:new', notification);
  return notification;
}

module.exports = {
  createNotification,
};
