import {
  Body,
  Controller,
  Delete,
  Get,
  Inject,
  Param,
  Patch,
  Post,
  Put,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import { type AuthUser, extractClientIp } from '../../common/auth/auth-cookies';
import { CurrentUser } from '../../common/auth/current-user.decorator';
import { JwtAuthGuard } from '../../common/auth/jwt-auth.guard';
import { Roles } from '../../common/auth/roles.decorator';
import { RolesGuard } from '../../common/auth/roles.guard';
import { CmsService } from './cms.service';

@Controller('cms')
export class CmsController {
  constructor(@Inject(CmsService) private readonly cmsService: CmsService) {}

  @Get('bootstrap')
  async getBootstrap() {
    return this.cmsService.getBootstrap();
  }

  @Get('pages/:slug')
  async getPage(@Param('slug') slug: string) {
    const page = await this.cmsService.getPublicPage(slug);
    return { page };
  }

  @Get('experiences')
  async listExperiences() {
    const items = await this.cmsService.listPublicExperiences();
    return { items };
  }

  @Get('experiences/:slug')
  async getExperience(@Param('slug') slug: string) {
    const experience = await this.cmsService.getPublicExperienceBySlug(slug);
    return { experience };
  }

  @Get('attractions')
  async listAttractions() {
    const items = await this.cmsService.listPublicAttractions();
    return { items };
  }

  @Get('gallery')
  async listGallery(@Query('category') category?: string) {
    const items = await this.cmsService.listPublicGallery(category);
    return { items };
  }

  @Get('testimonials')
  async listTestimonials() {
    const items = await this.cmsService.listPublicTestimonials();
    return { items };
  }

  @Get('faqs')
  async listFaqs(@Query('scope') scope?: string) {
    const items = await this.cmsService.listPublicFaqs(scope);
    return { items };
  }
}

@Controller('admin')
@UseGuards(JwtAuthGuard, RolesGuard)
export class AdminCmsController {
  constructor(@Inject(CmsService) private readonly cmsService: CmsService) {}

  @Get('settings')
  @Roles('SUPER_ADMIN', 'STAFF')
  async getSettings() {
    const settings = await this.cmsService.getAdminSettings();
    return { settings };
  }

  @Patch('settings')
  @Roles('SUPER_ADMIN')
  async updateSettings(
    @Body() body: unknown,
    @CurrentUser() actor: AuthUser,
    @Req() req: Request,
  ) {
    const settings = await this.cmsService.updateSettings(
      body,
      actor.id,
      extractClientIp(req),
    );
    return { settings };
  }

  @Get('pages')
  @Roles('SUPER_ADMIN', 'STAFF')
  async listPages() {
    const items = await this.cmsService.listAdminPages();
    return { items };
  }

  @Patch('pages/:slug')
  @Roles('SUPER_ADMIN', 'STAFF')
  async updatePage(
    @Param('slug') slug: string,
    @Body() body: unknown,
    @CurrentUser() actor: AuthUser,
    @Req() req: Request,
  ) {
    const page = await this.cmsService.updatePage(
      slug,
      body,
      actor.id,
      extractClientIp(req),
    );
    return { page };
  }

  @Put('pages/:slug/sections/:sectionKey')
  @Roles('SUPER_ADMIN', 'STAFF')
  async updateSection(
    @Param('slug') slug: string,
    @Param('sectionKey') sectionKey: string,
    @Body() body: unknown,
    @CurrentUser() actor: AuthUser,
    @Req() req: Request,
  ) {
    const section = await this.cmsService.updateSection(
      slug,
      sectionKey,
      body,
      actor.id,
      extractClientIp(req),
    );
    return { section };
  }

  // Experiences
  @Get('experiences')
  @Roles('SUPER_ADMIN', 'STAFF')
  async listExperiences() {
    const items = await this.cmsService.listAdminExperiences();
    return { items };
  }

  @Post('experiences')
  @Roles('SUPER_ADMIN', 'STAFF')
  async createExperience(
    @Body() body: unknown,
    @CurrentUser() actor: AuthUser,
    @Req() req: Request,
  ) {
    const experience = await this.cmsService.createExperience(
      body,
      actor.id,
      extractClientIp(req),
    );
    return { experience };
  }

  @Patch('experiences/reorder')
  @Roles('SUPER_ADMIN', 'STAFF')
  async reorderExperiences(
    @Body() body: unknown,
    @CurrentUser() actor: AuthUser,
    @Req() req: Request,
  ) {
    const items = await this.cmsService.reorderExperiences(
      body,
      actor.id,
      extractClientIp(req),
    );
    return { items };
  }

  @Patch('experiences/:id')
  @Roles('SUPER_ADMIN', 'STAFF')
  async updateExperience(
    @Param('id') id: string,
    @Body() body: unknown,
    @CurrentUser() actor: AuthUser,
    @Req() req: Request,
  ) {
    const experience = await this.cmsService.updateExperience(
      id,
      body,
      actor.id,
      extractClientIp(req),
    );
    return { experience };
  }

  @Delete('experiences/:id')
  @Roles('SUPER_ADMIN')
  async deleteExperience(
    @Param('id') id: string,
    @CurrentUser() actor: AuthUser,
    @Req() req: Request,
  ): Promise<{ ok: true }> {
    await this.cmsService.deleteExperience(
      id,
      actor.id,
      extractClientIp(req),
    );
    return { ok: true };
  }

  // Attractions
  @Get('attractions')
  @Roles('SUPER_ADMIN', 'STAFF')
  async listAttractions() {
    const items = await this.cmsService.listAdminAttractions();
    return { items };
  }

  @Post('attractions')
  @Roles('SUPER_ADMIN', 'STAFF')
  async createAttraction(
    @Body() body: unknown,
    @CurrentUser() actor: AuthUser,
    @Req() req: Request,
  ) {
    const attraction = await this.cmsService.createAttraction(
      body,
      actor.id,
      extractClientIp(req),
    );
    return { attraction };
  }

  @Patch('attractions/reorder')
  @Roles('SUPER_ADMIN', 'STAFF')
  async reorderAttractions(
    @Body() body: unknown,
    @CurrentUser() actor: AuthUser,
    @Req() req: Request,
  ) {
    const items = await this.cmsService.reorderAttractions(
      body,
      actor.id,
      extractClientIp(req),
    );
    return { items };
  }

  @Patch('attractions/:id')
  @Roles('SUPER_ADMIN', 'STAFF')
  async updateAttraction(
    @Param('id') id: string,
    @Body() body: unknown,
    @CurrentUser() actor: AuthUser,
    @Req() req: Request,
  ) {
    const attraction = await this.cmsService.updateAttraction(
      id,
      body,
      actor.id,
      extractClientIp(req),
    );
    return { attraction };
  }

  @Delete('attractions/:id')
  @Roles('SUPER_ADMIN')
  async deleteAttraction(
    @Param('id') id: string,
    @CurrentUser() actor: AuthUser,
    @Req() req: Request,
  ): Promise<{ ok: true }> {
    await this.cmsService.deleteAttraction(
      id,
      actor.id,
      extractClientIp(req),
    );
    return { ok: true };
  }

  // Gallery
  @Get('gallery')
  @Roles('SUPER_ADMIN', 'STAFF')
  async listGallery(@Query('category') category?: string) {
    const items = await this.cmsService.listAdminGallery(category);
    return { items };
  }

  @Post('gallery')
  @Roles('SUPER_ADMIN', 'STAFF')
  async createGalleryItem(
    @Body() body: unknown,
    @CurrentUser() actor: AuthUser,
    @Req() req: Request,
  ) {
    const galleryItem = await this.cmsService.createGalleryItem(
      body,
      actor.id,
      extractClientIp(req),
    );
    return { galleryItem };
  }

  @Patch('gallery/reorder')
  @Roles('SUPER_ADMIN', 'STAFF')
  async reorderGallery(
    @Body() body: unknown,
    @CurrentUser() actor: AuthUser,
    @Req() req: Request,
  ) {
    const items = await this.cmsService.reorderGallery(
      body,
      actor.id,
      extractClientIp(req),
    );
    return { items };
  }

  @Patch('gallery/:id')
  @Roles('SUPER_ADMIN', 'STAFF')
  async updateGalleryItem(
    @Param('id') id: string,
    @Body() body: unknown,
    @CurrentUser() actor: AuthUser,
    @Req() req: Request,
  ) {
    const galleryItem = await this.cmsService.updateGalleryItem(
      id,
      body,
      actor.id,
      extractClientIp(req),
    );
    return { galleryItem };
  }

  @Delete('gallery/:id')
  @Roles('SUPER_ADMIN')
  async deleteGalleryItem(
    @Param('id') id: string,
    @CurrentUser() actor: AuthUser,
    @Req() req: Request,
  ): Promise<{ ok: true }> {
    await this.cmsService.deleteGalleryItem(
      id,
      actor.id,
      extractClientIp(req),
    );
    return { ok: true };
  }

  // Testimonials
  @Get('testimonials')
  @Roles('SUPER_ADMIN', 'STAFF')
  async listTestimonials() {
    const items = await this.cmsService.listAdminTestimonials();
    return { items };
  }

  @Post('testimonials')
  @Roles('SUPER_ADMIN', 'STAFF')
  async createTestimonial(
    @Body() body: unknown,
    @CurrentUser() actor: AuthUser,
    @Req() req: Request,
  ) {
    const testimonial = await this.cmsService.createTestimonial(
      body,
      actor.id,
      extractClientIp(req),
    );
    return { testimonial };
  }

  @Patch('testimonials/reorder')
  @Roles('SUPER_ADMIN', 'STAFF')
  async reorderTestimonials(
    @Body() body: unknown,
    @CurrentUser() actor: AuthUser,
    @Req() req: Request,
  ) {
    const items = await this.cmsService.reorderTestimonials(
      body,
      actor.id,
      extractClientIp(req),
    );
    return { items };
  }

  @Patch('testimonials/:id')
  @Roles('SUPER_ADMIN', 'STAFF')
  async updateTestimonial(
    @Param('id') id: string,
    @Body() body: unknown,
    @CurrentUser() actor: AuthUser,
    @Req() req: Request,
  ) {
    const testimonial = await this.cmsService.updateTestimonial(
      id,
      body,
      actor.id,
      extractClientIp(req),
    );
    return { testimonial };
  }

  @Delete('testimonials/:id')
  @Roles('SUPER_ADMIN')
  async deleteTestimonial(
    @Param('id') id: string,
    @CurrentUser() actor: AuthUser,
    @Req() req: Request,
  ): Promise<{ ok: true }> {
    await this.cmsService.deleteTestimonial(
      id,
      actor.id,
      extractClientIp(req),
    );
    return { ok: true };
  }

  // FAQs
  @Get('faqs')
  @Roles('SUPER_ADMIN', 'STAFF')
  async listFaqs(@Query('scope') scope?: string) {
    const items = await this.cmsService.listAdminFaqs(scope);
    return { items };
  }

  @Post('faqs')
  @Roles('SUPER_ADMIN', 'STAFF')
  async createFaq(
    @Body() body: unknown,
    @CurrentUser() actor: AuthUser,
    @Req() req: Request,
  ) {
    const faq = await this.cmsService.createFaq(
      body,
      actor.id,
      extractClientIp(req),
    );
    return { faq };
  }

  @Patch('faqs/reorder')
  @Roles('SUPER_ADMIN', 'STAFF')
  async reorderFaqs(
    @Body() body: unknown,
    @CurrentUser() actor: AuthUser,
    @Req() req: Request,
  ) {
    const items = await this.cmsService.reorderFaqs(
      body,
      actor.id,
      extractClientIp(req),
    );
    return { items };
  }

  @Patch('faqs/:id')
  @Roles('SUPER_ADMIN', 'STAFF')
  async updateFaq(
    @Param('id') id: string,
    @Body() body: unknown,
    @CurrentUser() actor: AuthUser,
    @Req() req: Request,
  ) {
    const faq = await this.cmsService.updateFaq(
      id,
      body,
      actor.id,
      extractClientIp(req),
    );
    return { faq };
  }

  @Delete('faqs/:id')
  @Roles('SUPER_ADMIN')
  async deleteFaq(
    @Param('id') id: string,
    @CurrentUser() actor: AuthUser,
    @Req() req: Request,
  ): Promise<{ ok: true }> {
    await this.cmsService.deleteFaq(id, actor.id, extractClientIp(req));
    return { ok: true };
  }
}
